import bcrypt from 'bcrypt';
import { CriarParceiroDTO } from '../../../shared/dtos/parceiro/CriarParceiroDTO';
import { PontoColeta } from '../../entities/PontoColeta';
import { IParceiroRepository } from '../../repositories/IParceiroRepository';
import { IPontoColetaRepository } from '../../repositories/IPontoColetaRepository';
import { EmailService } from '../../../infrastructure/services/Email/EmailService';
import { renderParceiroStatusEmail } from '../../../infrastructure/services/Email/templates/parceiroUserTemplateEmail/parceiro.template';
import { Documento } from '../../value-objects/Documento';
import { Email } from '../../value-objects/Email';

export interface CriarParceiroInput extends Partial<CriarParceiroDTO> {
  nomePontoColeta?: string | null;
}

export interface CriarParceiroOptions {
  criadoPorAdmin?: boolean;
}

export class CriarParceiroUseCase {
  constructor(
    private readonly parceiroRepository: IParceiroRepository,
    private readonly pontoColetaRepository: IPontoColetaRepository
  ) {}

  async execute(data: CriarParceiroInput, options?: CriarParceiroOptions) {
    // ============================================================
    // 1. NORMALIZAÇÃO E VALIDAÇÕES BÁSICAS
    // ============================================================

    const isAdminRoute = Boolean(options?.criadoPorAdmin);
    const criadoPorAdmin =
      isAdminRoute || data.comoConheceu === 'Criado pelo Administrador';

    const emailNormalizado =
      typeof data.email === 'string' && data.email.trim() !== ''
        ? data.email.trim().toLowerCase()
        : null;

    const documentoNormalizado =
      typeof data.documento === 'string' && data.documento.replace(/\D/g, '') !== ''
        ? data.documento.replace(/\D/g, '')
        : null;

    const senhaInformada =
      typeof data.senha === 'string' && data.senha.trim() !== ''
        ? data.senha
        : null;

    const nomeNormalizado =
      typeof data.nome === 'string' && data.nome.trim() !== ''
        ? data.nome.trim()
        : null;

    const razaoSocialNormalizada =
      typeof data.razaoSocial === 'string' && data.razaoSocial.trim() !== ''
        ? data.razaoSocial.trim()
        : null;

    const tipoPessoa: 'FISICA' | 'JURIDICA' | null =
      data.tipoPessoa === 'FISICA' || data.tipoPessoa === 'JURIDICA'
        ? data.tipoPessoa
        : null;

    if (!isAdminRoute) {
      if (!tipoPessoa) {
        throw new Error('Tipo de pessoa é obrigatório');
      }
      if (!emailNormalizado) {
        throw new Error('E-mail é obrigatório');
      }
      if (!documentoNormalizado) {
        throw new Error('Documento (CPF ou CNPJ) é obrigatório');
      }
      if (!senhaInformada) {
        throw new Error('Senha é obrigatória');
      }
    } else {
      if (!nomeNormalizado && !razaoSocialNormalizada) {
        throw new Error('Informe o nome ou a razão social do parceiro.');
      }
    }

    if (emailNormalizado) {
      new Email(emailNormalizado);
    }

    if (documentoNormalizado) {
      this.validarDocumentoPorTipoPessoa(tipoPessoa, documentoNormalizado);
    }

    if (senhaInformada && senhaInformada.length < 6) {
      throw new Error('Senha deve ter no mínimo 6 caracteres');
    }

    // ============================================================
    // 2. VERIFICA SE JÁ EXISTE POR E-MAIL OU DOCUMENTO (SOMENTE SE INFORMADOS)
    // ============================================================

    const [parceiroPorEmail, parceiroPorDocumento] = await Promise.all([
      emailNormalizado
        ? this.parceiroRepository.findByEmail(emailNormalizado)
        : Promise.resolve(null),
      documentoNormalizado
        ? this.parceiroRepository.findByDocumento(documentoNormalizado)
        : Promise.resolve(null),
    ]);

    // ============================================================
    // 3. EVITA CONFLITO:
    //    e-mail pertence a uma pessoa e documento a outra
    // ============================================================

    if (
      parceiroPorEmail &&
      parceiroPorDocumento &&
      parceiroPorEmail.id !== parceiroPorDocumento.id
    ) {
      throw new Error(
        'O e-mail e o documento informados pertencem a cadastros diferentes.'
      );
    }

    // ============================================================
    // 4. IDENTIFICA CADASTRO EXISTENTE
    // ============================================================

    const parceiroExistente =
      parceiroPorEmail ?? parceiroPorDocumento ?? null;

    // ============================================================
    // 5. SE EXISTE E NÃO ESTÁ REJEITADO, NÃO PODE RECADASTRAR
    // ============================================================

    if (parceiroExistente) {
      if (parceiroExistente.statusAprovacaoParceiro === 'APROVADO') {
        throw new Error(
          'Já existe um parceiro aprovado com este e-mail ou documento.'
        );
      }

      if (parceiroExistente.statusAprovacaoParceiro === 'PENDENTE') {
        throw new Error(
          'Já existe um cadastro aguardando aprovação com este e-mail ou documento.'
        );
      }

      if (parceiroExistente.statusAprovacaoParceiro !== 'REJEITADO') {
        throw new Error(
          'Já existe um cadastro com este e-mail ou documento.'
        );
      }
    }

    // ============================================================
    // 6. GERA HASH DA NOVA SENHA (SOMENTE SE INFORMADA)
    // ============================================================

    const senhaHash = senhaInformada
      ? await bcrypt.hash(senhaInformada, 10)
      : null;

    const statusInicial: 'APROVADO' | 'PENDENTE' =
      criadoPorAdmin ? 'APROVADO' : 'PENDENTE';

    // ============================================================
    // 7. MONTA DADOS DO PARCEIRO
    // ============================================================

    const parceiroData: any = {
      tipoPessoa,

      tipoParceiro:
        data.tipoParceiro ??
        (tipoPessoa === 'JURIDICA' ? 'INSTITUCIONAL' : 'SOLIDARIO'),

      razaoSocial:
        tipoPessoa === 'JURIDICA'
          ? razaoSocialNormalizada ?? nomeNormalizado
          : razaoSocialNormalizada ?? null,

      nome:
        tipoPessoa === 'FISICA'
          ? nomeNormalizado ?? razaoSocialNormalizada
          : nomeNormalizado ?? razaoSocialNormalizada,

      email: emailNormalizado,

      senhaHash,

      documento: documentoNormalizado,

      telefone: data.telefone?.trim() ? data.telefone.trim() : null,

      redesSociais: data.redesSociais ?? null,

      aceiteMarketing: data.aceiteMarketing ?? false,

      parceiroIndicadorId: data.parceiroIndicadorId ?? null,

      outroParceiro: data.outroParceiro ?? null,

      comoConheceu:
        data.comoConheceu ??
        (criadoPorAdmin ? 'Criado pelo Administrador' : null),

      observacao: data.observacao ?? null,

      statusAprovacaoParceiro: statusInicial,

      responsavelLegal:
        tipoPessoa === 'JURIDICA'
          ? data.responsavelLegal?.trim() || null
          : null,

      criadoPorAdmin,
    };

    // ============================================================
    // 8. CRIA NOVO OU ATUALIZA O REJEITADO
    // ============================================================

    let parceiro;
    let recadastro = false;

    if (
      parceiroExistente &&
      parceiroExistente.statusAprovacaoParceiro === 'REJEITADO'
    ) {
      recadastro = true;

      parceiro = await this.parceiroRepository.update(
        parceiroExistente.id,
        parceiroData
      );
    } else {
      parceiro = await this.parceiroRepository.create(
        parceiroData
      );
    }

    // ============================================================
    // 9. CAPACIDADE DA BOMBONA
    // ============================================================

    const capacidadeBombona =
      data.capacidadeBombona ??
      this.determinarCapacidade(
        data.tipoPorte ?? 'MEDIO'
      );

    // ============================================================
    // 10. DADOS DO PONTO DE COLETA
    // ============================================================

    const pontoColetaData: Omit<
      PontoColeta,
      'id' | 'criadoEm'
    > = {
      parceiroId: parceiro.id,

      categoria:
        data.categoria ?? 7,

      cep:
        data.cep ?? '',

      logradouro:
        data.logradouro ?? '',

      numero:
        data.numero ?? '',

      bairro:
        data.bairro ?? '',

      cidade:
        data.cidade ?? 'Não informado',

      estado:
        data.estado,

      complemento:
        data.complemento,

      capacidadeBombona,

      expectativaGeracao:
        data.expectativaGeracao ?? 0,

      nivelAtualPct:
        data.nivelAtualPct ?? 0,

      statusBombona:
        'VAZIA',

      statusAprovacaoPontoColeta:
        statusInicial,

      nomePontoColeta:
        data.nomePontoColeta?.trim() ||
        (nomeNormalizado
          ? `Ponto ${nomeNormalizado}`
          : razaoSocialNormalizada
            ? `Ponto ${razaoSocialNormalizada}`
            : 'Ponto de Coleta'),

      longitude:
        data.longitude !== undefined && data.longitude !== null
          ? String(data.longitude)
          : '',

      latitude:
        data.latitude !== undefined && data.latitude !== null
          ? String(data.latitude)
          : '',
    };

    // ============================================================
    // 11. PONTO DE COLETA
    //
    // Se for recadastro:
    // atualiza o ponto existente.
    //
    // Se não houver ponto:
    // cria normalmente.
    // ============================================================

    if (recadastro) {
      const pontosExistentes =
        await this.pontoColetaRepository.findByParceiroId(
          parceiro.id
        );

      if (pontosExistentes.length > 0) {
        const pontoExistente = pontosExistentes[0];

        await this.pontoColetaRepository.update(
          pontoExistente.id,
          pontoColetaData
        );
      } else {
        await this.pontoColetaRepository.create(
          pontoColetaData
        );
      }
    } else {
      await this.pontoColetaRepository.create(
        pontoColetaData
      );
    }

    // ============================================================
    // 12. ENVIA E-MAIL (SOMENTE SE PARCEIRO POSSUIR E-MAIL)
    // ============================================================

    if (statusInicial === 'PENDENTE' && parceiro.email?.trim()) {
      this.enviarEmailConfirmacao(parceiro).catch(
        (err) => {
          console.error(
            'Erro ao enviar e-mail de confirmação:',
            err
          );
        }
      );
    }

    // ============================================================
    // 13. RETORNO
    // ============================================================

    if (recadastro) {
      return {
        mensagem:
          'Cadastro reenviado com sucesso! As informações foram atualizadas e serão analisadas novamente pela equipe.',
      };
    }

    return {
      mensagem: criadoPorAdmin
        ? 'Parceiro cadastrado e aprovado com sucesso!'
        : 'Cadastro realizado com sucesso! Aguarde a aprovação da equipe.',
    };
  }

  // ==============================================================
  // VALIDAÇÃO DE DOCUMENTO
  // ==============================================================

  private validarDocumentoPorTipoPessoa(
    tipoPessoa: 'FISICA' | 'JURIDICA' | null,
    documentoValor: string
  ) {
    let documento: Documento;

    try {
      documento = new Documento(documentoValor);
    } catch (error) {
      throw new Error(
        'Documento inválido: ' +
          (error as Error).message
      );
    }

    if (
      tipoPessoa === 'FISICA' &&
      documento.getTipo() !== 'CPF'
    ) {
      throw new Error(
        'Pessoa Física deve ter um CPF como documento.'
      );
    }

    if (
      tipoPessoa === 'JURIDICA' &&
      documento.getTipo() !== 'CNPJ'
    ) {
      throw new Error(
        'Pessoa Jurídica deve ter um CNPJ como documento.'
      );
    }
  }

  // ==============================================================
  // CAPACIDADE PADRÃO
  // ==============================================================

  private determinarCapacidade(
    porte: string
  ): number {
    const capacidades: Record<string, number> = {
      PEQUENO: 10,
      MEDIO: 20,
      GRANDE: 30,
    };

    return capacidades[porte] ?? 20;
  }

  // ==============================================================
  // E-MAIL
  // ==============================================================

  private async enviarEmailConfirmacao(
    parceiro: {
      razaoSocial: string | null;
      email: string | null;
      nome: string | null;
    }
  ) {
    if (!parceiro.email?.trim()) return;

    const template =
      renderParceiroStatusEmail({
        nome:
          parceiro.razaoSocial ||
          parceiro.nome ||
          'Parceiro',

        status: 'PENDENTE',
      });

    await EmailService.send({
      to: parceiro.email,
      subject: template.subject,
      html: template.html,
    });
  }
}