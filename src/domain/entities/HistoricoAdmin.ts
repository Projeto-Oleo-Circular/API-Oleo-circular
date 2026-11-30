export type AcaoHistoricoAdmin =
  | 'CRIAR'
  | 'EDITAR'
  | 'APROVAR'
  | 'REJEITAR'
  | 'ATUALIZAR_STATUS'
  | 'EXCLUIR';

export type EntidadeHistoricoAdmin =
  | 'PARCEIRO'
  | 'PONTO_COLETA'
  | 'SOLICITACAO_COLETA'
  | 'PARCEIRO_INDICADOR'
  | 'ADMIN';

export interface HistoricoAdmin {
  id: number;
  adminId: number | null;
  adminNome: string;
  adminEmail: string;
  acao: AcaoHistoricoAdmin;
  entidade: EntidadeHistoricoAdmin;
  entidadeId: number | null;
  descricao: string;
  detalhes: Record<string, unknown> | null;
  criadoEm: string;
}

export interface CriarHistoricoAdminInput {
  adminId: number | null;
  adminNome: string;
  adminEmail: string;
  acao: AcaoHistoricoAdmin;
  entidade: EntidadeHistoricoAdmin;
  entidadeId?: number | null;
  descricao: string;
  detalhes?: Record<string, unknown> | null;
}

export interface ListarHistoricoAdminFiltros {
  entidade?: EntidadeHistoricoAdmin;
  acao?: AcaoHistoricoAdmin;
  adminId?: number;
  busca?: string;
  page?: number;
  limit?: number;
}

export interface ListarHistoricoAdminResponse {
  items: HistoricoAdmin[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

