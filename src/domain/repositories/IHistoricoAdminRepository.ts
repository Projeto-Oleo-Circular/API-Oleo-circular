import {
  CriarHistoricoAdminInput,
  HistoricoAdmin,
  ListarHistoricoAdminFiltros,
  ListarHistoricoAdminResponse,
} from '../entities/HistoricoAdmin';

export interface IHistoricoAdminRepository {
  create(data: CriarHistoricoAdminInput): Promise<HistoricoAdmin>;
  listar(
    filtros?: ListarHistoricoAdminFiltros
  ): Promise<ListarHistoricoAdminResponse>;
}

