import { IParceiroRepository } from '../../repositories/IParceiroRepository';
import { IPontoColetaRepository } from '../../repositories/IPontoColetaRepository';
import { ISolicitacaoColetaRepository } from '../../repositories/ISolicitacaoColetaRepository';

/**
 * Caso de uso para exclusão lógica de parceiro por um administrador.
 * Exclui em cascata todos os pontos de coleta vinculados e suas respectivas
 * solicitações de coleta (em curso e concluídas), e por fim exclui o parceiro.
 */
export class ExcluirParceiroAdminUseCase {
  constructor(
    private readonly parceiroRepository: IParceiroRepository,
    private readonly pontoColetaRepository: IPontoColetaRepository,
    private readonly solicitacaoColetaRepository: ISolicitacaoColetaRepository
  ) {}

  async execute(parceiroId: number): Promise<void> {
    if (!Number.isInteger(parceiroId) || parceiroId <= 0) {
      throw new Error('ID do parceiro inválido.');
    }

    const parceiro = await this.parceiroRepository.findById(parceiroId);
    if (!parceiro) {
      throw new Error('Parceiro não encontrado.');
    }

    const pontosVinculados = await this.pontoColetaRepository.findByParceiroId(parceiroId);

    for (const ponto of pontosVinculados) {
      const solicitacoes =
        await this.solicitacaoColetaRepository.findByPontoColetaId(ponto.id);
      if (solicitacoes.length > 0) {
        await this.solicitacaoColetaRepository.softDeleteByPontoColetaId(ponto.id);
      }
      await this.pontoColetaRepository.delete(ponto.id);
    }

    await this.parceiroRepository.delete(parceiroId);
  }
}
