import { IParceiroRepository } from '../../repositories/IParceiroRepository';
import { IPontoColetaRepository } from '../../repositories/IPontoColetaRepository';
import { EmailService } from '../../../infrastructure/services/Email/EmailService';
import { renderParceiroStatusEmail } from '../../../infrastructure/services/Email/templates/parceiroUserTemplateEmail/parceiro.template';
export class AtualizarStatusParceiroUseCase {
  constructor(
    private readonly parceiroRepository: IParceiroRepository,
    private readonly pontoColetaRepository: IPontoColetaRepository,
  ) {}

  async execute(parceiroId: number, status: 'APROVADO' | 'REJEITADO' | 'PENDENTE', observacao?: string) {
    const parceiro = await this.parceiroRepository.findById(parceiroId);

    if (!parceiro) {
      throw new Error('Parceiro não encontrado');
    }

    const parceiroAtualizado = await this.parceiroRepository.updateStatusComObservacao(parceiroId, status, observacao ?? null);

    if (status === 'APROVADO') {
      const pontosPendentes = await this.pontoColetaRepository.findByParceiroId(parceiroId);
      const pontosAprovar = pontosPendentes.filter((ponto) => ponto.statusAprovacaoPontoColeta === 'PENDENTE');

      await Promise.all(
        pontosAprovar.map((ponto) =>
          this.pontoColetaRepository.updateStatusComObservacao(ponto.id, 'APROVADO', null),
        ),
      );
    }

    let emailNotificado = false;
    if (parceiroAtualizado.email?.trim()) {
      try {
        const template = renderParceiroStatusEmail({
          nome: parceiroAtualizado.razaoSocial || parceiroAtualizado.nome || 'Parceiro',
          status: status,
          observacao: status === 'REJEITADO' ? observacao : undefined,
        });

        await EmailService.send({
          to: parceiroAtualizado.email.trim(),
          subject: template.subject,
          html: template.html,
        });
        emailNotificado = true;
      } catch (error) {
        console.error('Erro ao enviar e-mail de status do parceiro:', error);
      }
    }

    return {
      id: parceiroAtualizado.id,
      razaoSocial: parceiroAtualizado.razaoSocial,
      statusAprovacaoParceiro: parceiroAtualizado.statusAprovacaoParceiro,
      emailNotificado,
    };
  }
}
