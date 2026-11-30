import { Request, Response } from 'express';
import { LoginAdminUseCase } from '../../../domain/use-cases/admin/LoginAdminUseCase';
import { AtualizarStatusParceiroUseCase } from '../../../domain/use-cases/admin/AtualizarStatusParceiroUseCase';
import { AtualizarStatusPontoColetaUseCase } from '../../../domain/use-cases/admin/AtualizarStatusPontoColetaUseCase';
import { ListarParceirosPendentesUseCase } from '../../../domain/use-cases/admin/ListarParceirosPendentesUseCase';
import { ListarTodosParceirosUseCase } from '../../../domain/use-cases/admin/ListarTodosParceirosUseCase';
import { ListarTodosPontosUseCase } from '../../../domain/use-cases/admin/ListarTodosPontosUseCase';
import { AtualizarStatusSolicitacaoUseCase } from '../../../domain/use-cases/solicitacao/AtualizarStatusSolicitacaoUseCase';
import { ListarTodasSolicitacoesColetaUseCase } from '../../../domain/use-cases/solicitacao/ListarTodasSolicitacoesColetaUseCase';
import { ListarSolicitacoesColetaQuerySchema } from '../../../shared/dtos/solicitacaoColeta/ListarSolicitacoesColetaQueryDTO';
import { ListarPontosColetaQuerySchema } from '../../../shared/dtos/pontoColeta/ListarPontosColetaQueryDTO';
import { GetAlogadoUseCase} from '../../../domain/use-cases/admin/getUserAUseCase'
import{AdminManageUseCase } from '../../../domain/use-cases/admin/AdminManageUseCase'
import { CriarParceiroUseCase } from '../../../domain/use-cases/parceiro/CriarParceiroUseCase';
import { AtualizarAdminUseCase } from '../../../domain/use-cases/admin/AtualizarAdminUseCase';
import { CriarSolicitacaoColetaAdminUseCase } from '../../../domain/use-cases/admin/CriarSolicitacaoColetaAdminUseCase';
import { ExcluirParceiroAdminUseCase } from '../../../domain/use-cases/admin/ExcluirParceiroAdminUseCase';
import { ExcluirPontoColetaAdminUseCase } from '../../../domain/use-cases/admin/ExcluirPontoColetaAdminUseCase';
import { ExcluirSolicitacaoColetaAdminUseCase } from '../../../domain/use-cases/admin/ExcluirSolicitacaoColetaAdminUseCase';
import {
  AcaoHistoricoAdmin,
  EntidadeHistoricoAdmin,
} from '../../../domain/entities/HistoricoAdmin';
import { historicoAdminService } from '../../services/HistoricoAdminService';
export class AdminController {
  constructor(
    private readonly loginAdminUseCase: LoginAdminUseCase,
    private readonly atualizarStatusParceiroUseCase: AtualizarStatusParceiroUseCase,
    private readonly atualizarStatusPontoColetaUseCase: AtualizarStatusPontoColetaUseCase,
    private readonly listarParceirosPendentesUseCase: ListarParceirosPendentesUseCase,
    private readonly listarTodosParceirosUseCase: ListarTodosParceirosUseCase,
    private readonly listarTodosPontosUseCase: ListarTodosPontosUseCase,
    private readonly atualizarStatusSolicitacaoUseCase: AtualizarStatusSolicitacaoUseCase,
    private readonly listarTodasSolicitacoesColetaUseCase: ListarTodasSolicitacoesColetaUseCase,
    private readonly getUser : GetAlogadoUseCase,
    private readonly adminUseCase: AdminManageUseCase ,
    private readonly criarParceiroUseCase: CriarParceiroUseCase,
    private readonly criarSolicitacaoColetaAdminUseCase: CriarSolicitacaoColetaAdminUseCase,
    private readonly atualizarAdminUseCase: AtualizarAdminUseCase,
    private readonly excluirParceiroAdminUseCase: ExcluirParceiroAdminUseCase,
    private readonly excluirPontoColetaAdminUseCase: ExcluirPontoColetaAdminUseCase,
    private readonly excluirSolicitacaoColetaAdminUseCase: ExcluirSolicitacaoColetaAdminUseCase

) {}

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, senha } = req.body;
      const result = await this.loginAdminUseCase.execute(email, senha);
      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(401).json({ message });
    }
  }

  async atualizarStatusParceiro(req: Request, res: Response): Promise<void> {
    try {
      const parceiroId = Array.isArray(req.params.id) ? Number(req.params.id[0]) : Number(req.params.id);
      const { status, observacao } = req.body;

      const allowedStatuses = ['APROVADO', 'REJEITADO', 'PENDENTE'] as const;
      if (!allowedStatuses.includes(status)) {
        throw new Error('Status inválido. Use APROVADO, REJEITADO ou PENDENTE.');
      }

      const result = await this.atualizarStatusParceiroUseCase.execute(
        parceiroId,
        status,
        observacao,
      );

      const acaoStatus: AcaoHistoricoAdmin =
        status === 'APROVADO'
          ? 'APROVAR'
          : status === 'REJEITADO'
            ? 'REJEITAR'
            : 'ATUALIZAR_STATUS';
      const nomeParceiro = result.razaoSocial || `#${parceiroId}`;
      void historicoAdminService.registrar({
        req,
        acao: acaoStatus,
        entidade: 'PARCEIRO',
        entidadeId: parceiroId,
        descricao:
          status === 'APROVADO'
            ? `Aprovou o parceiro ${nomeParceiro}`
            : status === 'REJEITADO'
              ? `Rejeitou o parceiro ${nomeParceiro}`
              : `Alterou status do parceiro ${nomeParceiro} para ${status}`,
        detalhes: { status, ...(observacao ? { observacao } : {}) },
      });

      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  async atualizarStatusPonto(req: Request, res: Response): Promise<void> {
    try {
      const pontoId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status, observacao } = req.body;

      const allowedStatuses = ['APROVADO', 'REJEITADO', 'PENDENTE'] as const;
      if (!allowedStatuses.includes(status)) {
        throw new Error('Status inválido. Use APROVADO, REJEITADO ou PENDENTE.');
      }

      const result = await this.atualizarStatusPontoColetaUseCase.execute(
        Number(pontoId),
        status,
        observacao,
      );

      const acaoStatus: AcaoHistoricoAdmin =
        status === 'APROVADO'
          ? 'APROVAR'
          : status === 'REJEITADO'
            ? 'REJEITAR'
            : 'ATUALIZAR_STATUS';
      void historicoAdminService.registrar({
        req,
        acao: acaoStatus,
        entidade: 'PONTO_COLETA',
        entidadeId: Number(pontoId),
        descricao:
          status === 'APROVADO'
            ? `Aprovou o ponto de coleta #${pontoId}`
            : status === 'REJEITADO'
              ? `Rejeitou o ponto de coleta #${pontoId}`
              : `Alterou status do ponto de coleta #${pontoId} para ${status}`,
        detalhes: { status, ...(observacao ? { observacao } : {}) },
      });

      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  async listarParceiros(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.listarTodosParceirosUseCase.execute();
      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  async listarPontos(req: Request, res: Response): Promise<void> {
    try {
      const filters = ListarPontosColetaQuerySchema.parse(req.query);
      const result = await this.listarTodosPontosUseCase.execute(filters);
      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  async listarPendentes(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.listarParceirosPendentesUseCase.execute();
      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  async me(req: Request, res: Response): Promise<void> {
  try {
    // Obtém o ID do usuário autenticado
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Usuário não autenticado' });
      return;
    }

    // Busca os dados completos do admin usando o ID
    const admin = await this.getUser.execute(userId);
    if (!admin) {
      res.status(404).json({ message: 'Admin não encontrado' });
      return;
    }

    // Retorna os dados (incluindo email, que pode vir do req.user ou do admin)
   res.status(200).json({
  id: admin.id,
  email: admin.email, // string
  nome: admin.nome,
  nivelAcesso: admin.nivelAcesso,
  ultimoAcesso: admin.ultimoAcesso,
});
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Erro ao carregar perfil' });
  }
}

  async atualizarStatus(req: Request, res: Response): Promise<void> {
    try {
      const solicitacaoId = Number(req.params.id);
      if (Number.isNaN(solicitacaoId)) {
        res.status(400).json({ message: 'ID da solicitação inválido.' });
        return;
      }

      const result = await this.atualizarStatusSolicitacaoUseCase.execute(
        solicitacaoId,
        req.body,
      );

      void historicoAdminService.registrar({
        req,
        acao: 'ATUALIZAR_STATUS',
        entidade: 'SOLICITACAO_COLETA',
        entidadeId: solicitacaoId,
        descricao: `Alterou o status da solicitação #${solicitacaoId} para ${req.body?.status ?? result.status}`,
        detalhes: {
          status: req.body?.status ?? result.status,
          ...(req.body?.volumeColetado !== undefined
            ? { volumeColetado: req.body.volumeColetado }
            : {}),
          ...(req.body?.dataAgendamento
            ? { dataAgendamento: req.body.dataAgendamento }
            : {}),
        },
      });

      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

    async listarSolicitacoes(req: Request, res: Response): Promise<void> {
    try {
      const filters = ListarSolicitacoesColetaQuerySchema.parse(req.query);
      const result = await this.listarTodasSolicitacoesColetaUseCase.execute(filters);
      res.status(200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
    }
    async criarAdmin(req: Request, res: Response) {
    try {
      const admin = await this.adminUseCase.criarAdmin(req.body);
      void historicoAdminService.registrar({
        req,
        acao: 'CRIAR',
        entidade: 'ADMIN',
        entidadeId: admin.id,
        descricao: `Criou o administrador ${admin.nome} (${admin.email})`,
        detalhes: { nivelAcesso: admin.nivelAcesso },
      });
      res.status(201).json(admin);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
}

  async alterarSenhaAdmin(req: Request, res: Response) {
    try {
      const { id, senhaAtual, novaSenha } = req.body;
      await this.adminUseCase.alterarSenhaAdmin(id, senhaAtual, novaSenha);
      res.json({ message: 'Senha alterada com sucesso' });
    } catch (error) {
     const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    
    }
  }

  // PARCEIRO
  async criarParceiro(req: Request, res: Response) {
    try {
      const parceiro = await this.criarParceiroUseCase.execute(req.body, {
        criadoPorAdmin: true,
      });
      const nomeParceiro = req.body?.razaoSocial || req.body?.nome || 'Novo parceiro';
      void historicoAdminService.registrar({
        req,
        acao: 'CRIAR',
        entidade: 'PARCEIRO',
        descricao: `Cadastrou o parceiro ${nomeParceiro}`,
        detalhes: {
          tipoParceiro: req.body?.tipoParceiro ?? null,
          comEmail: Boolean(req.body?.email?.trim?.()),
          comDocumento: Boolean(req.body?.documento?.trim?.()),
        },
      });
      res.status(201).json(parceiro);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  async atualizarParceiro(req: Request, res: Response) {
    try {
      const parceiroId = Number(req.params.id);
      const parceiro = await this.adminUseCase.atualizarParceiro(parceiroId, req.body);
      const nomeParceiro = parceiro.razaoSocial || parceiro.nome || `#${parceiroId}`;
      void historicoAdminService.registrar({
        req,
        acao: 'EDITAR',
        entidade: 'PARCEIRO',
        entidadeId: parceiroId,
        descricao: `Editou os dados do parceiro ${nomeParceiro}`,
        detalhes: {
          camposAlterados: Object.keys(req.body || {}).filter((k) => k !== 'senha'),
          senhaAtualizada: Boolean(req.body?.senha),
        },
      });
      res.json(parceiro);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      res.status(400).json({ message });
    }
  }

  private handleDeleteError(res: Response, error: unknown): void {
    const message = error instanceof Error ? error.message : 'Erro inesperado';
    let statusCode = 400;
    if (/não encontrad[oa]/i.test(message)) {
      statusCode = 404;
    } else if (/não é possível excluir/i.test(message)) {
      statusCode = 409;
    }
    res.status(statusCode).json({ message });
  }

  private parseIdParam(idParam: string | string[] | undefined): number {
    const raw = Array.isArray(idParam) ? idParam[0] : idParam;
    return Number(raw);
  }

  async excluirParceiro(req: Request, res: Response): Promise<void> {
    try {
      const id = this.parseIdParam(req.params.id);
      await this.excluirParceiroAdminUseCase.execute(id);
      void historicoAdminService.registrar({
        req,
        acao: 'EXCLUIR',
        entidade: 'PARCEIRO',
        entidadeId: id,
        descricao: `Excluiu o parceiro #${id} (e seus pontos e solicitações vinculadas)`,
      });
      res.status(204).send();
    } catch (error) {
      this.handleDeleteError(res, error);
    }
  }

  async excluirPonto(req: Request, res: Response): Promise<void> {
    try {
      const id = this.parseIdParam(req.params.id);
      await this.excluirPontoColetaAdminUseCase.execute(id);
      void historicoAdminService.registrar({
        req,
        acao: 'EXCLUIR',
        entidade: 'PONTO_COLETA',
        entidadeId: id,
        descricao: `Excluiu o ponto de coleta #${id} (e suas solicitações vinculadas)`,
      });
      res.status(204).send();
    } catch (error) {
      this.handleDeleteError(res, error);
    }
  }

  async excluirSolicitacaoColeta(req: Request, res: Response): Promise<void> {
    try {
      const id = this.parseIdParam(req.params.id);
      await this.excluirSolicitacaoColetaAdminUseCase.execute(id);
      void historicoAdminService.registrar({
        req,
        acao: 'EXCLUIR',
        entidade: 'SOLICITACAO_COLETA',
        entidadeId: id,
        descricao: `Excluiu a solicitação de coleta #${id}`,
      });
      res.status(204).send();
    } catch (error) {
      this.handleDeleteError(res, error);
    }
  }

 // ============================================================
// PARCEIROS INDICADORES
// ============================================================

async criarIndicador(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicador =
      await this.adminUseCase.criarIndicador(
        req.body
      );

    void historicoAdminService.registrar({
      req,
      acao: 'CRIAR',
      entidade: 'PARCEIRO_INDICADOR',
      entidadeId: indicador.id,
      descricao: `Cadastrou o parceiro indicador ${indicador.nome}`,
    });

    res.status(201).json(indicador);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}


// ============================================================
// LISTAR INDICADORES
// ============================================================

async listarIndicadoresAtivos(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicadores =
      await this.adminUseCase
        .listarIndicadoresAtivos();

    res.status(200).json(
      indicadores
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}


// ============================================================
// BUSCAR INDICADOR POR ID
// ============================================================

async buscarIndicadorPorId(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicadorId =
      Number(req.params.id);

    if (
      !indicadorId ||
      Number.isNaN(indicadorId)
    ) {
      res.status(400).json({
        message:
          'ID do parceiro indicador inválido',
      });

      return;
    }

    const indicador =
      await this.adminUseCase
        .buscarIndicadorPorId(
          indicadorId
        );

    if (!indicador) {
      res.status(404).json({
        message:
          'Parceiro indicador não encontrado',
      });

      return;
    }

    res.status(200).json(
      indicador
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}


// ============================================================
// ATUALIZAR INDICADOR
// ============================================================

async atualizarIndicador(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicadorId =
      Number(req.params.id);

    if (
      !indicadorId ||
      Number.isNaN(indicadorId)
    ) {
      res.status(400).json({
        message:
          'ID do parceiro indicador inválido',
      });

      return;
    }

    const indicador =
      await this.adminUseCase
        .atualizarIndicador(
          indicadorId,
          req.body
        );

    void historicoAdminService.registrar({
      req,
      acao: 'EDITAR',
      entidade: 'PARCEIRO_INDICADOR',
      entidadeId: indicadorId,
      descricao: `Atualizou o parceiro indicador ${indicador.nome || `#${indicadorId}`}`,
    });

    res.status(200).json(
      indicador
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}


// ============================================================
// EXCLUIR INDICADOR
// ============================================================

async excluirIndicador(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicadorId =
      Number(req.params.id);

    if (
      !indicadorId ||
      Number.isNaN(indicadorId)
    ) {
      res.status(400).json({
        message:
          'ID do parceiro indicador inválido',
      });

      return;
    }

    await this.adminUseCase
      .excluirIndicador(
        indicadorId
      );

    void historicoAdminService.registrar({
      req,
      acao: 'EXCLUIR',
      entidade: 'PARCEIRO_INDICADOR',
      entidadeId: indicadorId,
      descricao: `Excluiu o parceiro indicador #${indicadorId}`,
    });

    res.status(204).send();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}


// ============================================================
// CRIAR PONTO PARA O INDICADOR
//
// Essa é a parte principal da arquitetura nova.
//
// Indicador
//      ↓
// Parceiro Local
//      ↓
// Ponto de coleta
// ============================================================

async criarPontoIndicador(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicadorId =
      Number(req.params.id);

    if (
      !indicadorId ||
      Number.isNaN(indicadorId)
    ) {
      res.status(400).json({
        message:
          'ID do parceiro indicador inválido',
      });

      return;
    }

    const result =
      await this.adminUseCase
        .criarPontoColetaIndicador(
          indicadorId,
          req.body
        );

    /*
     * result terá:
     *
     * {
     *   ponto: {...},
     *
     *   parceiro: {
     *      id,
     *      email
     *   },
     *
     *   acesso: {
     *      email,
     *      senhaTemporaria,
     *      primeiroAcesso
     *   } | null
     * }
     *
     * acesso será null quando o Parceiro Local
     * já existia.
     */

    res.status(201).json({
      message:
        result.acesso
          ? 'Ponto de coleta e acesso do parceiro criados com sucesso'
          : 'Ponto de coleta criado com sucesso',

      ponto:
        result.ponto,

      parceiro:
        result.parceiro,

      acesso:
        result.acesso,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}


// ============================================================
// LISTAR PONTOS DO INDICADOR
// ============================================================

async listarPontosIndicador(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const indicadorId =
      Number(req.params.id);

    if (
      !indicadorId ||
      Number.isNaN(indicadorId)
    ) {
      res.status(400).json({
        message:
          'ID do parceiro indicador inválido',
      });

      return;
    }

    const pontos =
      await this.adminUseCase
        .listarPontosDoIndicador(
          indicadorId
        );

    res.status(200).json({
      indicadorId,

      quantidade:
        pontos.length,

      pontos,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro inesperado';

    res.status(400).json({
      message,
    });
  }
}
  async atualizarAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { nome, email, senhaAtual, novaSenha, nivelAcesso } = req.body;

      const adminAtualizado = await this.atualizarAdminUseCase.execute(Number(id), {
        nome,
        email,
        senhaAtual,
        novaSenha,
        nivelAcesso,
      });

      void historicoAdminService.registrar({
        req,
        acao: 'EDITAR',
        entidade: 'ADMIN',
        entidadeId: adminAtualizado.id,
        descricao: `Atualizou o perfil do administrador ${adminAtualizado.nome}`,
        detalhes: { senhaAlterada: Boolean(novaSenha) },
      });

      res.status(200).json({
        id: adminAtualizado.id,
        nome: adminAtualizado.nome,
        email: adminAtualizado.email,
        nivelAcesso: adminAtualizado.nivelAcesso,
        atulizadoEm: adminAtualizado.atulizadoEm,
      });
    } catch (error: any) {
      const message = error.message || 'Erro inesperado ao atualizar administrador';
      res.status(400).json({ message });
    }
  }

  async criar(req: Request, res: Response) {
    try {
      const result = await this.criarSolicitacaoColetaAdminUseCase.execute(req.body);
      void historicoAdminService.registrar({
        req,
        acao: 'CRIAR',
        entidade: 'SOLICITACAO_COLETA',
        entidadeId: result.solicitacao?.id ?? null,
        descricao: `Criou a solicitação de coleta #${result.solicitacao?.id ?? ''} para o ponto #${req.body?.pontoColetaId ?? ''}`,
        detalhes: {
          pontoColetaId: req.body?.pontoColetaId,
          volumeInformado: req.body?.volumeInformado,
        },
      });
      return res.status(201).json(result);
    } catch (error) {
      if (error instanceof Error) {
        return res.status(400).json({ message: error.message });
      }
      return res.status(500).json({ message: 'Erro interno do servidor.' });
    }
  }

  async listarHistorico(req: Request, res: Response): Promise<void> {
    try {
      const entidade = typeof req.query.entidade === 'string' && req.query.entidade.trim()
        ? (req.query.entidade.trim() as EntidadeHistoricoAdmin)
        : undefined;
      const acao = typeof req.query.acao === 'string' && req.query.acao.trim()
        ? (req.query.acao.trim() as AcaoHistoricoAdmin)
        : undefined;
      const adminId = req.query.adminId ? Number(req.query.adminId) : undefined;
      const busca = typeof req.query.busca === 'string' ? req.query.busca : undefined;
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 15;

      const resultado = await historicoAdminService.listar({
        entidade,
        acao,
        adminId: adminId && !Number.isNaN(adminId) ? adminId : undefined,
        busca,
        page,
        limit,
      });

      res.status(200).json(resultado);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao listar histórico de movimentações';
      res.status(400).json({ message });
    }
  }

  }

