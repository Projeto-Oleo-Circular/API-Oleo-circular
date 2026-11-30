const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  HistoricoAdminService,
} = require('../dist/infrastructure/services/HistoricoAdminService');
const {
  DBScriptHistoricoAdminRepository,
} = require('../dist/infrastructure/repositories/DBScriptHistoricoAdminRepository');
const { pool } = require('../dist/shared/config/db');
const adminRoutes =
  require('../dist/infrastructure/http/routes/admin.routes').default;

describe('Histórico de movimentações administrativas', () => {
  it('deve registrar a rota GET /historico no router admin', () => {
    const getRoutes = adminRoutes.stack
      .filter((layer) => layer.route && layer.route.methods.get)
      .map((layer) => layer.route.path);

    assert.ok(getRoutes.includes('/historico'));
  });

  it('HistoricoAdminService deve registrar ação com nome e email do admin logado', async () => {
    let saved = null;
    const historicoRepo = {
      create: async (data) => {
        saved = data;
        return { id: 1, ...data, criadoEm: '2026-11-29T19:00:00.000Z' };
      },
      listar: async () => ({ items: [], total: 0, page: 1, limit: 15, totalPages: 1 }),
    };
    const adminRepo = {
      findById: async (id) => ({ id, nome: 'Amanda Admin', email: 'amanda@admin.com' }),
    };

    const service = new HistoricoAdminService(historicoRepo, adminRepo);
    await service.registrar({
      req: { user: { id: 7, email: 'amanda@admin.com', tipo: 'admin' } },
      acao: 'APROVAR',
      entidade: 'PARCEIRO',
      entidadeId: 42,
      descricao: 'Aprovou o parceiro Restaurante Exemplo',
      detalhes: { status: 'APROVADO' },
    });

    assert.equal(saved.adminId, 7);
    assert.equal(saved.adminNome, 'Amanda Admin');
    assert.equal(saved.adminEmail, 'amanda@admin.com');
    assert.equal(saved.acao, 'APROVAR');
    assert.equal(saved.entidade, 'PARCEIRO');
    assert.equal(saved.entidadeId, 42);
  });

  it('HistoricoAdminService deve ignorar usuários não-admin e nunca lançar erro se o banco falhar', async () => {
    let createCalled = false;
    const historicoRepo = {
      create: async () => {
        createCalled = true;
        throw new Error('DB offline');
      },
      listar: async () => ({ items: [], total: 0, page: 1, limit: 15, totalPages: 1 }),
    };
    const adminRepo = {
      findById: async () => ({ id: 1, nome: 'Admin', email: 'a@a.com' }),
    };

    const service = new HistoricoAdminService(historicoRepo, adminRepo);

    await service.registrar({
      req: { user: { id: 9, email: 'parceiro@teste.com', tipo: 'parceiro' } },
      acao: 'EDITAR',
      entidade: 'PONTO_COLETA',
      descricao: 'Não deve registrar',
    });
    assert.equal(createCalled, false);

    // Quando é admin e ocorre erro no banco, não deve rejeitar a promise
    await assert.doesNotReject(() =>
      service.registrar({
        req: { user: { id: 1, email: 'a@a.com', tipo: 'admin' } },
        acao: 'EXCLUIR',
        entidade: 'PARCEIRO',
        descricao: 'Excluiu parceiro',
      })
    );
    assert.equal(createCalled, true);
  });

  it('DBScriptHistoricoAdminRepository deve listar movimentações com filtros e paginação', async () => {
    const repo = new DBScriptHistoricoAdminRepository();
    const originalQuery = pool.query;
    const queries = [];

    pool.query = async (sql, params) => {
      queries.push({ sql, params });
      if (/CREATE TABLE IF NOT EXISTS/i.test(sql)) {
        return { rows: [] };
      }
      if (/SELECT COUNT/i.test(sql)) {
        return { rows: [{ total: '1' }] };
      }
      return {
        rows: [
          {
            id: 10,
            admin_id: 2,
            admin_nome: 'Amanda',
            admin_email: 'amanda@admin.com',
            acao: 'EXCLUIR',
            entidade: 'PONTO_COLETA',
            entidade_id: 15,
            descricao: 'Excluiu o ponto de coleta #15',
            detalhes: null,
            criado_em: new Date('2026-11-29T22:00:00.000Z'),
          },
        ],
      };
    };

    try {
      const res = await repo.listar({
        entidade: 'PONTO_COLETA',
        acao: 'EXCLUIR',
        busca: 'Amanda',
        page: 1,
        limit: 10,
      });

      assert.equal(res.total, 1);
      assert.equal(res.items.length, 1);
      assert.equal(res.items[0].adminNome, 'Amanda');
      assert.equal(res.items[0].acao, 'EXCLUIR');
      assert.equal(res.items[0].entidade, 'PONTO_COLETA');
      assert.ok(queries.some((q) => /CREATE TABLE IF NOT EXISTS admin_historico_movimentacoes/i.test(q.sql)));
    } finally {
      pool.query = originalQuery;
    }
  });
});

