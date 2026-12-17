import { SERVER_ERROR } from 'upgrade_types';
import { LogRepository } from '../../../src/api/repositories/LogRepository';
import { Container } from '../../../src/typeorm-typedi-extensions';

describe('LogRepository.getLogsForExportUsers', () => {
  let queryRunner: { query: jest.Mock; release: jest.Mock };
  let dataSource: { createQueryRunner: jest.Mock; defaultReplicationModeForReads: jest.Mock };
  let repo: LogRepository;

  beforeEach(() => {
    queryRunner = {
      query: jest.fn().mockResolvedValue([{ id: 'q1', userId: 'u1' }]),
      release: jest.fn().mockResolvedValue(undefined),
    };
    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
      defaultReplicationModeForReads: jest.fn().mockReturnValue('slave'),
    };
    jest.spyOn(Container, 'getDataSource').mockReturnValue(dataSource as any);
    repo = Object.create(LogRepository.prototype);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads through a replica (read-mode) query runner and releases it', async () => {
    const rows = await repo.getLogsForExportUsers('exp1', ['u1', 'u2']);

    expect(Container.getDataSource).toHaveBeenCalledWith('export');
    expect(dataSource.createQueryRunner).toHaveBeenCalledWith('slave');
    expect(queryRunner.query).toHaveBeenCalledWith(expect.stringContaining('"batchLogs" AS MATERIALIZED'), [
      'exp1',
      ['u1', 'u2'],
    ]);
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([{ id: 'q1', userId: 'u1' }]);
  });

  it('releases the query runner and reports a repository error when the query fails', async () => {
    queryRunner.query.mockRejectedValue(new Error('connection reset'));

    await expect(repo.getLogsForExportUsers('exp1', ['u1'])).rejects.toMatchObject({
      message: 'connection reset',
      type: SERVER_ERROR.QUERY_FAILED,
      functionName: 'getLogsForExportUsers',
    });
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('does not open a query runner for an empty batch', async () => {
    await expect(repo.getLogsForExportUsers('exp1', [])).resolves.toEqual([]);
    expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
  });
});
