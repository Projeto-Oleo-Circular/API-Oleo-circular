import { Request } from 'express';
import {
  AcaoHistoricoAdmin,
  EntidadeHistoricoAdmin,
  ListarHistoricoAdminFiltros,
  ListarHistoricoAdminResponse,
} from '../../domain/entities/HistoricoAdmin';
import { IAdminRepository } from '../../domain/repositories/IAdminRepository';
import { IHistoricoAdminRepository } from '../../domain/repositories/IHistoricoAdminRepository';
import { DBScriptAdminRepository } from '../repositories/DBScriptAdminRepository';
import { DBScriptHistoricoAdminRepository } from '../repositories/DBScriptHistoricoAdminRepository';

export interface RegistrarAcaoParams {
  req: Request;
  acao: AcaoHistoricoAdmin;
  entidade: EntidadeHistoricoAdmin;
  entidadeId?: number | null;
  descricao: string;
  detalhes?: Record<string, unknown> | null;
}

export class HistoricoAdminService {
  constructor(
    private readonly historicoRepository: IHistoricoAdminRepository = new DBScriptHistoricoAdminRepository(),
    private readonly adminRepository: IAdminRepository = new DBScriptAdminRepository()
  ) {}

  async registrar({
    req,
    acao,
    entidade,
    entidadeId = null,
    descricao,
    detalhes = null,
  }: RegistrarAcaoParams): Promise<void> {
    if (!req.user || req.user.tipo !== 'admin') {
      return;
    }

    try {
      const admin = await this.adminRepository.findById(req.user.id);
      const adminNome = admin?.nome || req.user.email || 'Administrador';
      const adminEmail = admin?.email || req.user.email || '';

      await this.historicoRepository.create({
        adminId: req.user.id,
        adminNome,
        adminEmail,
        acao,
        entidade,
        entidadeId,
        descricao,
        detalhes,
      });
    } catch (error) {
      // Nunca interrompe a operação principal caso o log de auditoria falhe
      console.error('Erro ao registrar histórico de movimentação admin:', error);
    }
  }

  async listar(
    filtros?: ListarHistoricoAdminFiltros
  ): Promise<ListarHistoricoAdminResponse> {
    return this.historicoRepository.listar(filtros);
  }
}

export const historicoAdminService = new HistoricoAdminService();

