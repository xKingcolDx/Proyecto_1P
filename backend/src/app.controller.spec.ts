import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './modules/prisma/prisma.service';

describe('AppController', () => {
  let appController: AppController;
  const prisma = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    appController = app.get<AppController>(AppController);
  });

  it('responde en la raíz', () => {
    expect(appController.getHello()).toBe('Hello World!');
  });

  it('health informa la base de datos disponible', async () => {
    await expect(appController.health()).resolves.toMatchObject({ status: 'ok', database: 'up' });
  });
});
