import {
  AcaoHistoricoAdmin,
  CriarHistoricoAdminInput,
  EntidadeHistoricoAdmin,
  HistoricoAdmin,
  ListarHistoricoAdminFiltros,
  ListarHistoricoAdminResponse,
} from '../../domain/entities/HistoricoAdmin';
import { IHistoricoAdminRepository } from '../../domain/repositories/IHistoricoAdminRepository';
import { pool } from '../../shared/config/db';

interface HistoricoAdminRow {
  id: number;
  admin_id: number | null;
  admin_nome: string;
  admin_email: string;
  acao: string;
  entidade: string;
  entidade_id: number | null;
  descricao: string;
  detalhes: Record<string, unknown> | null;
  criado_em: string | Date;
}

export class DBScriptHistoricoAdminRepository
  implements IHistoricoAdminRepository
{
  private tableInitialized = false;

  private async ensureTableExists(): Promise<void> {
    if (this.tableInitialized) return;

    await pool.query(`
      CREATE TABLE IF NOT EXISTS admin_historico_movimentacoes (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER NULL REFERENCES admins(id) ON DELETE SET NULL,
        admin_nome VARCHAR(255) NOT NULL,
        admin_email VARCHAR(255) NOT NULL,
        acao VARCHAR(50) NOT NULL,
        entidade VARCHAR(50) NOT NULL,
        entidade_id INTEGER NULL,
        descricao TEXT NOT NULL,
        detalhes JSONB NULL,
        criado_em TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    this.tableInitialized = true;
  }

  async create(data: CriarHistoricoAdminInput): Promise<HistoricoAdmin> {
    await this.ensureTableExists();

    const result = await pool.query<HistoricoAdminRow>(
      `
      INSERT INTO admin_historico_movimentacoes (
        admin_id,
        admin_nome,
        admin_email,
        acao,
        entidade,
        entidade_id,
        descricao,
        detalhes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
      RETURNING *
      `,
      [
        data.adminId ?? null,
        data.adminNome,
        data.adminEmail,
        data.acao,
        data.entidade,
        data.entidadeId ?? null,
        data.descricao,
        data.detalhes ? JSON.stringify(data.detalhes) : null,
      ]
    );

    return this.mapToEntity(result.rows[0]);
  }

  async listar(
    filtros: ListarHistoricoAdminFiltros = {}
  ): Promise<ListarHistoricoAdminResponse> {
    await this.ensureTableExists();

    const page = Math.max(1, Number(filtros.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filtros.limit) || 15));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (filtros.entidade) {
      conditions.push(`entidade = $${paramIndex++}`);
      params.push(filtros.entidade);
    }

    if (filtros.acao) {
      conditions.push(`acao = $${paramIndex++}`);
      params.push(filtros.acao);
    }

    if (filtros.adminId && Number.isInteger(filtros.adminId)) {
      conditions.push(`admin_id = $${paramIndex++}`);
      params.push(filtros.adminId);
    }

    if (filtros.busca && filtros.busca.trim() !== '') {
      conditions.push(
        `(admin_nome ILIKE $${paramIndex} OR admin_email ILIKE $${paramIndex} OR descricao ILIKE $${paramIndex})`
      );
      params.push(`%${filtros.busca.trim()}%`);
      paramIndex++;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query<{ total: string }>(
      `
      SELECT COUNT(*)::text AS total
      FROM admin_historico_movimentacoes
      ${whereClause}
      `,
      params
    );

    const total = Number(countResult.rows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const itemsResult = await pool.query<HistoricoAdminRow>(
      `
      SELECT *
      FROM admin_historico_movimentacoes
      ${whereClause}
      ORDER BY criado_em DESC, id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex}
      `,
      listParams
    );

    return {
      items: itemsResult.rows.map((row) => this.mapToEntity(row)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private mapToEntity(row: HistoricoAdminRow): HistoricoAdmin {
    return {
      id: row.id,
      adminId: row.admin_id ?? null,
      adminNome: row.admin_nome,
      adminEmail: row.admin_email,
      acao: row.acao as AcaoHistoricoAdmin,
      entidade: row.entidade as EntidadeHistoricoAdmin,
      entidadeId: row.entidade_id ?? null,
      descricao: row.descricao,
      detalhes: row.detalhes ?? null,
      criadoEm:
        row.criado_em instanceof Date
          ? row.criado_em.toISOString()
          : String(row.criado_em),
    };
  }
}

