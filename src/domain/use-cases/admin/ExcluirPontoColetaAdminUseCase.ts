import { IPontoColetaRepository } from '../../repositories/IPontoColetaRepository';
import { ISolicitacaoColetaRepository } from '../../repositories/ISolicitacaoColetaRepository';

/**
 * Caso de uso para exclusão lógica de ponto de coleta por um administrador.
 * Exclui em cascata todas as solicitações de coleta vinculadas (em curso e concluídas)
 * e, em seguida, exclui o ponto de coleta, mantendo o parceiro intacto.
 */
export class ExcluirPontoColetaAdminUseCase {
  constructor(
    private readonly pontoColetaRepository: IPontoColetaRepository,
    private readonly solicitacaoColetaRepository: ISolicitacaoColetaRepository
  ) {}

  async execute(pontoColetaId: number): Promise<void> {
    if (!Number.isInteger(pontoColetaId) || pontoColetaId <= 0) {
      throw new Error('ID do ponto de coleta inválido.');
    }

    const ponto = await this.pontoColetaRepository.findById(pontoColetaId);
    if (!ponto) {
      throw new Error('Ponto de coleta não encontrado.');
    }

    const solicitacoesVinculadas =
      await this.solicitacaoColetaRepository.findByPontoColetaId(pontoColetaId);
    if (solicitacoesVinculadas.length > 0) {
      await this.solicitacaoColetaRepository.softDeleteByPontoColetaId(pontoColetaId);
    }

    await this.pontoColetaRepository.delete(pontoColetaId);
  }
}
