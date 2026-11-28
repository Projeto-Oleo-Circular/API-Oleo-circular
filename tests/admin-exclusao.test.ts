const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const {
  ExcluirSolicitacaoColetaAdminUseCase,
} = require('../dist/domain/use-cases/admin/ExcluirSolicitacaoColetaAdminUseCase');
const {
  ExcluirPontoColetaAdminUseCase,
} = require('../dist/domain/use-cases/admin/ExcluirPontoColetaAdminUseCase');
const {
  ExcluirParceiroAdminUseCase,
} = require('../dist/domain/use-cases/admin/ExcluirParceiroAdminUseCase');
const {
  DBScriptSolicitacaoRepository,
} = require('../dist/infrastructure/repositories/DBScriptSolicitacaoRepository');
const {
  DBScriptPontoColetaRepository,
} = require('../dist/infrastructure/repositories/DBScriptPontoColetaRepository');
const {
  DBScriptParceiroRepository,
} = require('../dist/infrastructure/repositories/DBScriptParceiroRepository');
const { pool } = require('../dist/shared/config/db');
const {
  AdminController,
} = require('../dist/infrastructure/http/controllers/AdminController');
const {
  AuthMiddleware,
} = require('../dist/infrastructure/http/middlewares/AuthMiddleware');
const adminRoutes =
  require('../dist/infrastructure/http/routes/admin.routes').default;

function createMockResponse() {
  const res = {
    statusCode: 200,
    body: undefined,
    sent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send() {
      this.sent = true;
      return this;
    },
  };
  return res;
}

describe('Use-cases de exclusão pelo admin', () => {
  describe('ExcluirSolicitacaoColetaAdminUseCase', () => {
    it('deve excluir uma solicitação existente', async () => {
      let deletedId = null;
      const repo = {
        findById: async (id) => ({ id, pontoColetaId: 10, status: 'AGUARDANDO' }),
        delete: async (id) => {
          deletedId = id;
        },
      };

      const useCase = new ExcluirSolicitacaoColetaAdminUseCase(repo);
      await useCase.execute(5);

      assert.equal(deletedId, 5);
    });

    it('deve falhar quando o ID é inválido', async () => {
      const repo = { findById: async () => null, delete: async () => {} };
      const useCase = new ExcluirSolicitacaoColetaAdminUseCase(repo);

      await assert.rejects(() => useCase.execute(0), {
        message: 'ID da solicitação de coleta inválido.',
      });
      await assert.rejects(() => useCase.execute(Number.NaN), {
        message: 'ID da solicitação de coleta inválido.',
      });
    });

    it('deve falhar quando a solicitação não existe', async () => {
      let deleteCalled = false;
      const repo = {
        findById: async () => null,
        delete: async () => {
          deleteCalled = true;
        },
      };

      const useCase = new ExcluirSolicitacaoColetaAdminUseCase(repo);

      await assert.rejects(() => useCase.execute(99), {
        message: 'Solicitação de coleta não encontrada.',
      });
      assert.equal(deleteCalled, false);
    });
  });

  describe('ExcluirPontoColetaAdminUseCase', () => {
    it('deve excluir um ponto de coleta sem solicitações vinculadas', async () => {
      let deletedId = null;
      const pontoRepo = {
        findById: async (id) => ({ id, parceiroId: 42 }),
        delete: async (id) => {
          deletedId = id;
        },
      };
      const solicitacaoRepo = {
        findAtivaByPontoColetaId: async () => null,
        findByPontoColetaId: async () => [],
        softDeleteByPontoColetaId: async () => {},
      };

      const useCase = new ExcluirPontoColetaAdminUseCase(pontoRepo, solicitacaoRepo);
      await useCase.execute(12);

      assert.equal(deletedId, 12);
    });

    it('deve excluir em cascata solicitações em curso e concluídas antes de excluir o ponto', async () => {
      const steps = [];
      const pontoRepo = {
        findById: async (id) => ({ id, parceiroId: 42 }),
        delete: async (id) => {
          steps.push(`deletePonto:${id}`);
        },
      };
      const solicitacaoRepo = {
        findByPontoColetaId: async () => [
          { id: 100, status: 'AGUARDANDO' },
          { id: 200, status: 'CONCLUIDA' },
        ],
        softDeleteByPontoColetaId: async (pontoId) => {
          steps.push(`softDeleteSolicitacoes:${pontoId}`);
        },
      };

      const useCase = new ExcluirPontoColetaAdminUseCase(pontoRepo, solicitacaoRepo);
      await useCase.execute(12);

      assert.deepEqual(steps, ['softDeleteSolicitacoes:12', 'deletePonto:12']);
    });

    it('deve falhar quando o ID é inválido', async () => {
      const pontoRepo = { findById: async () => null, delete: async () => {} };
      const solicitacaoRepo = {
        findAtivaByPontoColetaId: async () => null,
        findByPontoColetaId: async () => [],
        softDeleteByPontoColetaId: async () => {},
      };
      const useCase = new ExcluirPontoColetaAdminUseCase(pontoRepo, solicitacaoRepo);

      await assert.rejects(() => useCase.execute(-1), {
        message: 'ID do ponto de coleta inválido.',
      });
    });

    it('deve falhar quando o ponto não existe', async () => {
      const pontoRepo = { findById: async () => null, delete: async () => {} };
      const solicitacaoRepo = {
        findAtivaByPontoColetaId: async () => null,
        findByPontoColetaId: async () => [],
        softDeleteByPontoColetaId: async () => {},
      };
      const useCase = new ExcluirPontoColetaAdminUseCase(pontoRepo, solicitacaoRepo);

      await assert.rejects(() => useCase.execute(77), {
        message: 'Ponto de coleta não encontrado.',
      });
    });
  });

  describe('ExcluirParceiroAdminUseCase', () => {
    it('deve excluir um parceiro sem pontos vinculados', async () => {
      let deletedId = null;
      const parceiroRepo = {
        findById: async (id) => ({ id, nome: 'Parceiro Teste' }),
        delete: async (id) => {
          deletedId = id;
        },
      };
      const pontoRepo = {
        findByParceiroId: async () => [],
        delete: async () => {},
      };
      const solicitacaoRepo = {
        findAtivaByPontoColetaId: async () => null,
        findByPontoColetaId: async () => [],
        softDeleteByPontoColetaId: async () => {},
      };

      const useCase = new ExcluirParceiroAdminUseCase(
        parceiroRepo,
        pontoRepo,
        solicitacaoRepo
      );
      await useCase.execute(3);

      assert.equal(deletedId, 3);
    });

    it('deve excluir em cascata pontos e solicitações (em curso e concluídas) antes de excluir o parceiro', async () => {
      const steps = [];
      const parceiroRepo = {
        findById: async (id) => ({ id, nome: 'Parceiro Teste' }),
        delete: async (id) => {
          steps.push(`deleteParceiro:${id}`);
        },
      };
      const pontoRepo = {
        findByParceiroId: async () => [{ id: 10 }, { id: 11 }],
        delete: async (id) => {
          steps.push(`deletePonto:${id}`);
        },
      };
      const solicitacaoRepo = {
        findByPontoColetaId: async (pontoId) =>
          pontoId === 10
            ? [{ id: 300, status: 'CONCLUIDA' }]
            : [{ id: 55, status: 'AGENDADA' }],
        softDeleteByPontoColetaId: async (pontoId) => {
          steps.push(`softDeleteSolicitacoes:${pontoId}`);
        },
      };

      const useCase = new ExcluirParceiroAdminUseCase(
        parceiroRepo,
        pontoRepo,
        solicitacaoRepo
      );
      await useCase.execute(3);

      assert.deepEqual(steps, [
        'softDeleteSolicitacoes:10',
        'deletePonto:10',
        'softDeleteSolicitacoes:11',
        'deletePonto:11',
        'deleteParceiro:3',
      ]);
    });

    it('deve falhar quando o ID é inválido', async () => {
      const parceiroRepo = { findById: async () => null, delete: async () => {} };
      const pontoRepo = { findByParceiroId: async () => [], delete: async () => {} };
      const solicitacaoRepo = {
        findAtivaByPontoColetaId: async () => null,
        findByPontoColetaId: async () => [],
        softDeleteByPontoColetaId: async () => {},
      };
      const useCase = new ExcluirParceiroAdminUseCase(
        parceiroRepo,
        pontoRepo,
        solicitacaoRepo
      );

      await assert.rejects(() => useCase.execute(Number.NaN), {
        message: 'ID do parceiro inválido.',
      });
    });

    it('deve falhar quando o parceiro não existe', async () => {
      const parceiroRepo = { findById: async () => null, delete: async () => {} };
      const pontoRepo = { findByParceiroId: async () => [], delete: async () => {} };
      const solicitacaoRepo = {
        findAtivaByPontoColetaId: async () => null,
        findByPontoColetaId: async () => [],
        softDeleteByPontoColetaId: async () => {},
      };
      const useCase = new ExcluirParceiroAdminUseCase(
        parceiroRepo,
        pontoRepo,
        solicitacaoRepo
      );

      await assert.rejects(() => useCase.execute(88), {
        message: 'Parceiro não encontrado.',
      });
    });
  });
});

describe('Soft delete nos repositórios (deleted_at)', () => {
  it('DBScriptSolicitacaoRepository.delete deve realizar soft delete em solicitacoes_coleta', async () => {
    const repo = new DBScriptSolicitacaoRepository();
    const originalQuery = pool.query;
    let capturedSql = '';
    let capturedParams = [];

    pool.query = async (sql, params) => {
      capturedSql = sql;
      capturedParams = params;
      return { rowCount: 1 };
    };

    try {
      await repo.delete(15);
      assert.match(capturedSql, /UPDATE solicitacoes_coleta/i);
      assert.match(capturedSql, /SET\s+deleted_at\s*=\s*NOW\(\)/i);
      assert.match(capturedSql, /deleted_at IS NULL/i);
      assert.deepEqual(capturedParams, [15]);
    } finally {
      pool.query = originalQuery;
    }
  });

  it('DBScriptPontoColetaRepository.delete deve realizar soft delete em pontos_coleta', async () => {
    const repo = new DBScriptPontoColetaRepository();
    const originalQuery = pool.query;
    let capturedSql = '';
    let capturedParams = [];

    pool.query = async (sql, params) => {
      capturedSql = sql;
      capturedParams = params;
      return { rowCount: 1 };
    };

    try {
      await repo.delete(22);
      assert.match(capturedSql, /UPDATE pontos_coleta/i);
      assert.match(capturedSql, /deleted_at\s*=\s*NOW\(\)/i);
      assert.match(capturedSql, /deleted_at IS NULL/i);
      assert.deepEqual(capturedParams, [22]);
    } finally {
      pool.query = originalQuery;
    }
  });

  it('DBScriptParceiroRepository.delete deve realizar soft delete em parceiros', async () => {
    const repo = new DBScriptParceiroRepository();
    const originalQuery = pool.query;
    let capturedSql = '';
    let capturedParams = [];

    pool.query = async (sql, params) => {
      capturedSql = sql;
      capturedParams = params;
      return { rowCount: 1 };
    };

    try {
      await repo.delete(33);
      assert.match(capturedSql, /UPDATE parceiros/i);
      assert.match(capturedSql, /SET\s+deleted_at\s*=\s*NOW\(\)/i);
      assert.match(capturedSql, /deleted_at IS NULL/i);
      assert.deepEqual(capturedParams, [33]);
    } finally {
      pool.query = originalQuery;
    }
  });

  it('repositórios devem lançar erro quando registro não existe ou já foi excluído (rowCount === 0)', async () => {
    const solicitacaoRepo = new DBScriptSolicitacaoRepository();
    const pontoRepo = new DBScriptPontoColetaRepository();
    const parceiroRepo = new DBScriptParceiroRepository();
    const originalQuery = pool.query;

    pool.query = async () => ({ rowCount: 0 });

    try {
      await assert.rejects(() => solicitacaoRepo.delete(999), {
        message: 'Erro ao excluir solicitação de coleta: Solicitação de coleta não encontrada.',
      });
      await assert.rejects(() => pontoRepo.delete(999), {
        message: 'Erro ao excluir ponto de coleta: Ponto de coleta não encontrado.',
      });
      await assert.rejects(() => parceiroRepo.delete(999), {
        message: 'Erro ao excluir parceiro: Parceiro não encontrado.',
      });
    } finally {
      pool.query = originalQuery;
    }
  });
});

describe('AdminController e rotas admin de exclusão', () => {
  it('deve retornar 204 ao excluir parceiro, ponto e solicitação com sucesso', async () => {
    const controller = new AdminController(
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      { execute: async () => {} },
      { execute: async () => {} },
      { execute: async () => {} }
    );

    for (const method of [
      'excluirParceiro',
      'excluirPonto',
      'excluirSolicitacaoColeta',
    ]) {
      const res = createMockResponse();
      await controller[method]({ params: { id: '10' } }, res);
      assert.equal(res.statusCode, 204);
      assert.equal(res.sent, true);
    }
  });

  it('deve retornar 404 quando registro não for encontrado e 400 para ID inválido', async () => {
    const controller = new AdminController(
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {
        execute: async (id) => {
          if (Number.isNaN(id)) throw new Error('ID do parceiro inválido.');
          throw new Error('Parceiro não encontrado.');
        },
      },
      {
        execute: async () => {
          throw new Error('Ponto de coleta não encontrado.');
        },
      },
      {
        execute: async () => {
          throw new Error('Solicitação de coleta não encontrada.');
        },
      }
    );

    const res400 = createMockResponse();
    await controller.excluirParceiro({ params: { id: 'abc' } }, res400);
    assert.equal(res400.statusCode, 400);

    const res404Parceiro = createMockResponse();
    await controller.excluirParceiro({ params: { id: '99' } }, res404Parceiro);
    assert.equal(res404Parceiro.statusCode, 404);

    const res404Ponto = createMockResponse();
    await controller.excluirPonto({ params: { id: '99' } }, res404Ponto);
    assert.equal(res404Ponto.statusCode, 404);

    const res404Solicitacao = createMockResponse();
    await controller.excluirSolicitacaoColeta(
      { params: { id: '99' } },
      res404Solicitacao
    );
    assert.equal(res404Solicitacao.statusCode, 404);
  });

  it('deve retornar 409 quando houver conflito de vínculo ativo ao excluir ponto ou parceiro', async () => {
    const controller = new AdminController(
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {
        execute: async () => {
          throw new Error(
            'Não é possível excluir o parceiro pois existem pontos de coleta com solicitações de coleta ativas vinculadas.'
          );
        },
      },
      {
        execute: async () => {
          throw new Error(
            'Não é possível excluir o ponto de coleta pois existem solicitações de coleta ativas vinculadas.'
          );
        },
      },
      { execute: async () => {} }
    );

    const res409Parceiro = createMockResponse();
    await controller.excluirParceiro({ params: { id: '1' } }, res409Parceiro);
    assert.equal(res409Parceiro.statusCode, 409);

    const res409Ponto = createMockResponse();
    await controller.excluirPonto({ params: { id: '2' } }, res409Ponto);
    assert.equal(res409Ponto.statusCode, 409);
  });

  it('deve registrar as rotas DELETE no router admin e restringir à role admin', () => {
    const deleteRoutes = adminRoutes.stack
      .filter((layer) => layer.route && layer.route.methods.delete)
      .map((layer) => layer.route.path);

    assert.ok(deleteRoutes.includes('/parceiros/:id'));
    assert.ok(deleteRoutes.includes('/pontos/:id'));
    assert.ok(deleteRoutes.includes('/solicitacoes-coleta/:id'));

    const requireAdmin = AuthMiddleware.requireRole('admin');

    const resForbidden = createMockResponse();
    let nextCalledForParceiro = false;
    requireAdmin(
      { user: { id: 1, email: 'p@teste.com', tipo: 'parceiro' } },
      resForbidden,
      () => {
        nextCalledForParceiro = true;
      }
    );
    assert.equal(resForbidden.statusCode, 403);
    assert.equal(nextCalledForParceiro, false);

    const resAllowed = createMockResponse();
    let nextCalledForAdmin = false;
    requireAdmin(
      { user: { id: 1, email: 'a@teste.com', tipo: 'admin' } },
      resAllowed,
      () => {
        nextCalledForAdmin = true;
      }
    );
    assert.equal(nextCalledForAdmin, true);
  });
});

