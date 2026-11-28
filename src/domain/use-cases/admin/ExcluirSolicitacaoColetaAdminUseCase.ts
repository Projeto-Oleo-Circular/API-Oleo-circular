import { ISolicitacaoColetaRepository } from '../../repositories/ISolicitacaoColetaRepository';

/**
 * Caso de uso para exclusão de solicitação de coleta por um administrador.
 */
export class ExcluirSolicitacaoColetaAdminUseCase {
  constructor(
    private readonly solicitacaoColetaRepository: ISolicitacaoColetaRepository
  ) {}

  async execute(solicitacaoId: number): Promise<void> {
    if (!Number.isInteger(solicitacaoId) || solicitacaoId <= 0) {
      throw new Error('ID da solicitação de coleta inválido.');
    }

    const solicitacao = await this.solicitacaoColetaRepository.findById(solicitacaoId);
    if (!solicitacao) {
      throw new Error('Solicitação de coleta não encontrada.');
    }

    await this.solicitacaoColetaRepository.delete(solicitacaoId);
  }
}

