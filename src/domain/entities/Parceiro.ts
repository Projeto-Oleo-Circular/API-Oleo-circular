export interface Parceiro {
  id: number;
  email: string | null;
  senhaHash: string | null;
  documento: string | null;
  razaoSocial: string | null; 
  nome: string | null; 
  telefone?: string | null;
  redesSociais?: string[] | null;
  aceiteMarketing: boolean;
  parceiroIndicadorId?: number;
  expectativaGeracao?: number | null;
  tipoParceiro: 'INSTITUCIONAL' | 'COMUNITARIO' | 'SOLIDARIO';
  statusAprovacaoParceiro: 'PENDENTE' | 'APROVADO' | 'REJEITADO';
  tipoPorte?: 'PEQUENO' | 'MEDIO' | 'GRANDE';
  criadoEm: string;
  tipoPessoa: 'FISICA' | 'JURIDICA' | null;
  responsavelLegal?: string | null;
  indicadorOrigemId?: number | null;
  primeiroAcesso?: boolean;
  deletedAt?: Date | string | null;
}

