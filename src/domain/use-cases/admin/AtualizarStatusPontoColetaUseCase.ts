import { IPontoColetaRepository } from '../../repositories/IPontoColetaRepository';
import { IParceiroRepository } from '../../repositories/IParceiroRepository';
import { EmailService } from '../../../infrastructure/services/Email/EmailService';
import { renderParceiroStatusEmail } from '../../../infrastructure/services/Email/templates/parceiroUserTemplateEmail/parceiro.template';

export class AtualizarStatusPontoColetaUseCase {
  constructor(
    private readonly pontoColetaRepository: IPontoColetaRepository,
    private readonly parceiroRepository: IParceiroRepository,
  ) {}

  async execute(
    pontoColetaId: number,
    status: 'APROVADO' | 'REJEITADO' | 'PENDENTE',
    observacao?: string,
  ) {
    const ponto = await this.pontoColetaRepository.findById(pontoColetaId);

    if (!ponto) {
      throw new Error('Ponto de coleta não encontrado');
    }

    const parceiro = await this.parceiroRepository.findById(ponto.parceiroId);

    if (!parceiro) {
      throw new Error('Parceiro vinculado a este ponto não foi encontrado');
    }

    if (status === 'APROVADO') {
      const statusParceiro = String(parceiro.statusAprovacaoParceiro || '')
        .trim()
        .toUpperCase();

      if (statusParceiro !== 'APROVADO') {
        throw new Error(
          'Não é possível aprovar este ponto de coleta pois o parceiro responsável ainda encontra-se com cadastro pendente ou rejeitado.'
        );
      }
    }

    const pontoAtualizado =
      await this.pontoColetaRepository.updateStatusComObservacao(
        pontoColetaId,
        status,
        observacao ?? null,
      );

    let emailNotificado = false;
    if (parceiro.email?.trim()) {
      try {
        const template = renderParceiroStatusEmail({
          nome: parceiro.razaoSocial || parceiro.nome || 'Parceiro',
          status,
          observacao: status === 'REJEITADO' ? observacao : undefined,
        });

        await EmailService.send({
          to: parceiro.email.trim(),
          subject: template.subject,
          html: template.html,
        });
        emailNotificado = true;
      } catch (error) {
        console.error('Erro ao enviar e-mail de status de ponto:', error);
      }
    }

    return {
      id: pontoAtualizado.id,
      parceiroId: pontoAtualizado.parceiroId,
      cep: pontoAtualizado.cep,
      bairro: pontoAtualizado.bairro,
      statusAprovacaoPontoColeta: pontoAtualizado.statusAprovacaoPontoColeta,
      emailNotificado,
    };
  }
}