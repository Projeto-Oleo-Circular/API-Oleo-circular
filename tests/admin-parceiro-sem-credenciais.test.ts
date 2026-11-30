const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  CriarParceiroUseCase,
} = require('../dist/domain/use-cases/parceiro/CriarParceiroUseCase');
const {
  LoginParceiroUseCase,
} = require('../dist/domain/use-cases/parceiro/LoginParceiroUseCase');
const {
  AdminManageUseCase,
} = require('../dist/domain/use-cases/admin/AdminManageUseCase');
const {
  DBScriptParceiroRepository,
} = require('../dist/infrastructure/repositories/DBScriptParceiroRepository');
const { pool } = require('../dist/shared/config/db');
const {
  PLACEHOLDER_SENHA_HASH,
  isPlaceholderEmail,
  isPlaceholderDocumento,
} = require('../dist/shared/utils/placeholder-utils');
const {
  AtualizarStatusParceiroUseCase,
} = require('../dist/domain/use-cases/admin/AtualizarStatusParceiroUseCase');
const {
  AtualizarStatusPontoColetaUseCase,
} = require('../dist/domain/use-cases/admin/AtualizarStatusPontoColetaUseCase');
const {
  AtualizarStatusSolicitacaoUseCase,
} = require('../dist/domain/use-cases/solicitacao/AtualizarStatusSolicitacaoUseCase');
const {
  EmailService,
} = require('../dist/infrastructure/services/Email/EmailService');
const adminRoutes =
  require('../dist/infrastructure/http/routes/admin.routes').default;

describe('Cadastro administrativo simplificado (sem e-mail, CPF/CNPJ ou senha)', () => {
  it('deve registrar as rotas POST /parceiros e PUT /parceiros/:id no router admin', () => {
    const postRoutes = adminRoutes.stack
      .filter((layer) => layer.route && layer.route.methods.post)
      .map((layer) => layer.route.path);
    const putRoutes = adminRoutes.stack
      .filter((layer) => layer.route && layer.route.methods.put)
      .map((layer) => layer.route.path);

    assert.ok(postRoutes.includes('/parceiros'));
    assert.ok(putRoutes.includes('/parceiros/:id'));
  });

  it('deve permitir cadastrar com e-mail e senha sem CPF/CNPJ e realizar login na área do parceiro', async () => {
    let savedParceiro = null;

    const parceiroRepo = {
      findByEmail: async (email) =>
        savedParceiro && savedParceiro.email === email ? savedParceiro : null,
      findByDocumento: async () => null,
      create: async (data) => {
        savedParceiro = { id: 301, ...data };
        return savedParceiro;
      },
    };
    const pontoRepo = { create: async (data) => ({ id: 401, ...data }) };

    const criarUC = new CriarParceiroUseCase(parceiroRepo, pontoRepo);
    await criarUC.execute(
      {
        nome: 'Restaurante Sem CNPJ',
        email: 'restaurante@teste.com',
        senha: 'senha123',
        tipoParceiro: 'INSTITUCIONAL',
        cep: '45700000',
        logradouro: 'Av Central',
        numero: '50',
        bairro: 'Centro',
        cidade: 'Itapetinga',
        estado: 'BA',
        capacidadeBombona: 50,
      },
      { criadoPorAdmin: true }
    );

    assert.equal(savedParceiro.documento, null);
    assert.equal(savedParceiro.email, 'restaurante@teste.com');
    assert.ok(savedParceiro.senhaHash);

    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    const loginUC = new LoginParceiroUseCase(parceiroRepo);
    const loginResult = await loginUC.execute({
      email: 'restaurante@teste.com',
      senha: 'senha123',
    });

    assert.ok(loginResult.token);
    assert.equal(loginResult.parceiro.email, 'restaurante@teste.com');
  });

  it('deve habilitar login na área do parceiro quando o admin edita e adiciona e-mail e senha', async () => {
    let parceiroDb = {
      id: 501,
      nome: 'Local Sem Acesso Inicial',
      razaoSocial: null,
      email: null,
      documento: null,
      senhaHash: null,
      statusAprovacaoParceiro: 'APROVADO',
    };

    const parceiroRepo = {
      findByEmail: async (email) =>
        parceiroDb.email === email ? parceiroDb : null,
      findByDocumento: async () => null,
      update: async (_id, data) => {
        parceiroDb = { ...parceiroDb, ...data };
        return parceiroDb;
      },
    };

    const adminManageUC = new AdminManageUseCase({}, parceiroRepo, {}, {});
    const atualizado = await adminManageUC.atualizarParceiro(501, {
      email: 'novoacesso@teste.com',
      senha: 'novaSenha123',
    });

    assert.equal(atualizado.email, 'novoacesso@teste.com');
    assert.ok(atualizado.senhaHash);

    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    const loginUC = new LoginParceiroUseCase(parceiroRepo);
    const loginResult = await loginUC.execute({
      email: 'novoacesso@teste.com',
      senha: 'novaSenha123',
    });

    assert.ok(loginResult.token);
    assert.equal(loginResult.parceiro.id, 501);
  });

  it('deve permitir ao admin cadastrar parceiro sem e-mail, sem CPF/CNPJ e sem senha', async () => {
    let createdParceiro = null;
    let createdPonto = null;
    let findByEmailCalled = false;
    let findByDocumentoCalled = false;

    const parceiroRepo = {
      findByEmail: async () => {
        findByEmailCalled = true;
        return null;
      },
      findByDocumento: async () => {
        findByDocumentoCalled = true;
        return null;
      },
      create: async (data) => {
        createdParceiro = { id: 101, ...data };
        return createdParceiro;
      },
    };

    const pontoRepo = {
      create: async (data) => {
        createdPonto = { id: 202, ...data };
        return createdPonto;
      },
    };

    const useCase = new CriarParceiroUseCase(parceiroRepo, pontoRepo);

    const resultado = await useCase.execute(
      {
        nome: 'Associação Comunitária Vila Nova',
        tipoParceiro: 'COMUNITARIO',
        cep: '45700000',
        logradouro: 'Rua das Flores',
        numero: '12',
        bairro: 'Centro',
        cidade: 'Itapetinga',
        estado: 'BA',
        capacidadeBombona: 50,
      },
      { criadoPorAdmin: true }
    );

    assert.equal(findByEmailCalled, false);
    assert.equal(findByDocumentoCalled, false);
    assert.equal(createdParceiro.email, null);
    assert.equal(createdParceiro.documento, null);
    assert.equal(createdParceiro.senhaHash, null);
    assert.equal(createdParceiro.statusAprovacaoParceiro, 'APROVADO');
    assert.equal(createdPonto.statusAprovacaoPontoColeta, 'APROVADO');
    assert.equal(createdPonto.nomePontoColeta, 'Ponto Associação Comunitária Vila Nova');
    assert.match(resultado.mensagem, /cadastrado e aprovado/i);
  });

  it('deve continuar bloqueando cadastro público sem e-mail ou documento', async () => {
    const parceiroRepo = {
      findByEmail: async () => null,
      findByDocumento: async () => null,
      create: async () => ({ id: 1 }),
    };
    const pontoRepo = { create: async () => ({ id: 1 }) };
    const useCase = new CriarParceiroUseCase(parceiroRepo, pontoRepo);

    await assert.rejects(
      () =>
        useCase.execute({
          tipoPessoa: 'FISICA',
          nome: 'Visitante Sem Email',
          documento: '12345678901',
          senha: '123456',
        }),
      { message: 'E-mail é obrigatório' }
    );

    await assert.rejects(
      () =>
        useCase.execute({
          tipoPessoa: 'FISICA',
          nome: 'Visitante Sem Documento',
          email: 'visitante@teste.com',
          senha: '123456',
        }),
      { message: 'Documento (CPF ou CNPJ) é obrigatório' }
    );
  });

  it('deve validar formato de e-mail e documento quando preenchidos no cadastro admin', async () => {
    const parceiroRepo = {
      findByEmail: async () => null,
      findByDocumento: async () => null,
      create: async () => ({ id: 1 }),
    };
    const pontoRepo = { create: async () => ({ id: 1 }) };
    const useCase = new CriarParceiroUseCase(parceiroRepo, pontoRepo);

    await assert.rejects(
      () =>
        useCase.execute(
          { nome: 'Local Teste', email: 'email-invalido' },
          { criadoPorAdmin: true }
        ),
      { message: 'E-mail inválido' }
    );

    await assert.rejects(
      () =>
        useCase.execute(
          { nome: 'Local Teste', documento: '12345' },
          { criadoPorAdmin: true }
        ),
      { message: /Documento inválido/i }
    );
  });
});

describe('Notificações por e-mail quando o parceiro não possui e-mail', () => {
  it('não deve tentar enviar e-mail ao atualizar status de parceiro, ponto ou solicitação sem e-mail', async () => {
    const originalSend = EmailService.send;
    let sendCalls = 0;
    EmailService.send = async () => {
      sendCalls += 1;
    };

    try {
      const parceiroSemEmail = {
        id: 50,
        nome: 'Local Sem Email',
        razaoSocial: null,
        email: null,
        statusAprovacaoParceiro: 'APROVADO',
      };

      const statusParceiroUC = new AtualizarStatusParceiroUseCase(
        {
          findById: async () => parceiroSemEmail,
          updateStatusComObservacao: async () => parceiroSemEmail,
        },
        {
          findByParceiroId: async () => [],
          updateStatusComObservacao: async () => ({}),
        }
      );
      const resParceiro = await statusParceiroUC.execute(50, 'APROVADO');
      assert.equal(resParceiro.emailNotificado, false);

      const statusPontoUC = new AtualizarStatusPontoColetaUseCase(
        {
          findById: async () => ({
            id: 70,
            parceiroId: 50,
            cep: '45700000',
            bairro: 'Centro',
          }),
          updateStatusComObservacao: async () => ({
            id: 70,
            parceiroId: 50,
            cep: '45700000',
            bairro: 'Centro',
            statusAprovacaoPontoColeta: 'APROVADO',
          }),
        },
        { findById: async () => parceiroSemEmail }
      );
      const resPonto = await statusPontoUC.execute(70, 'APROVADO');
      assert.equal(resPonto.emailNotificado, false);

      const statusSolicitacaoUC = new AtualizarStatusSolicitacaoUseCase(
        {
          findById: async () => ({
            id: 90,
            pontoColetaId: 70,
            status: 'AGUARDANDO',
            observacoes: null,
          }),
          update: async (_id, payload) => ({
            id: 90,
            pontoColetaId: 70,
            ...payload,
          }),
        },
        {
          findById: async () => ({
            id: 70,
            parceiroId: 50,
            logradouro: 'Rua A',
            numero: '10',
            bairro: 'Centro',
          }),
          update: async () => ({}),
        },
        { findById: async () => parceiroSemEmail }
      );
      await statusSolicitacaoUC.execute(90, { status: 'EM_ROTA' });

      assert.equal(sendCalls, 0);
    } finally {
      EmailService.send = originalSend;
    }
  });
});

describe('Placeholders transparentes no repositório (sem alterar schema do banco)', () => {
  it('deve persistir placeholders não-nulos e únicos quando email, documento e senhaHash forem null, retornando null na entidade', async () => {
    const repo = new DBScriptParceiroRepository();
    const originalConnect = pool.connect;
    let capturedInsertParams = null;

    pool.connect = async () => ({
      query: async (sql, params) => {
        if (/INSERT INTO parceiros\b/i.test(sql)) {
          capturedInsertParams = params;
          return {
            rows: [
              {
                id: 777,
                tipo_pessoa: params[0],
                tipo_parceiro: params[1],
                razao_social: params[2],
                nome: params[3],
                email: params[4],
                senha_hash: params[5],
                documento: params[6],
                telefone: params[7],
                status_aprovacao_parceiro: params[15],
                redes_sociais: [],
              },
            ],
          };
        }
        return { rows: [{ id: 1 }] };
      },
      release: () => {},
    });

    try {
      const entity = await repo.create({
        tipoPessoa: null,
        tipoParceiro: 'COMUNITARIO',
        razaoSocial: null,
        nome: 'Associação Sem Credenciais',
        email: null,
        senhaHash: null,
        documento: null,
        telefone: null,
        statusAprovacaoParceiro: 'APROVADO',
      });

      assert.ok(isPlaceholderEmail(capturedInsertParams[4]));
      assert.equal(capturedInsertParams[5], PLACEHOLDER_SENHA_HASH);
      assert.ok(isPlaceholderDocumento(capturedInsertParams[6]));
      assert.equal(capturedInsertParams[2], 'Associação Sem Credenciais');

      // Na resposta da API / entidade, volta tudo como null!
      assert.equal(entity.email, null);
      assert.equal(entity.documento, null);
      assert.equal(entity.senhaHash, null);
    } finally {
      pool.connect = originalConnect;
    }
  });
});

