import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { QueryFailedError, EntityNotFoundError } from 'typeorm';
import { RespostaErro } from '../dominio/query/RespostaErro.query';

interface ExcecaoResolvida {
  codigoStatus: number;
  erro: string;
  mensagem: string | string[];
}

@Catch()
export class TratamentoGlobalExcecoesFilter implements ExceptionFilter {
  private readonly logger = new Logger(TratamentoGlobalExcecoesFilter.name);

  private readonly PADROES_VIOLACAO_RESTRICAO = [
    /UNIQUE constraint failed/i,
    /SQLITE_CONSTRAINT/i,
    /FOREIGN KEY constraint failed/i,
    /NOT NULL constraint failed/i,
    /duplicate key/i,
    /violates unique constraint/i,
  ];

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(excecao: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const request = ctx.getRequest();

    const { codigoStatus, erro, mensagem } = this.resolverExcecao(excecao);

    this.registrarErro(excecao, codigoStatus, request);

    const resposta: RespostaErro = {
      codigoStatus,
      erro,
      mensagem,
      caminho: httpAdapter.getRequestUrl(request),
      metodo: httpAdapter.getRequestMethod(request),
      timestamp: new Date().toISOString(),
    };

    httpAdapter.reply(ctx.getResponse(), resposta, codigoStatus);
  }

  private resolverExcecao(excecao: unknown): ExcecaoResolvida {
    if (excecao instanceof HttpException) {
      return this.resolverHttpException(excecao);
    }

    if (excecao instanceof QueryFailedError) {
      return this.resolverErroQueryFalha(excecao);
    }

    if (excecao instanceof EntityNotFoundError) {
      return {
        codigoStatus: HttpStatus.NOT_FOUND,
        erro: 'Not Found',
        mensagem: excecao.message,
      };
    }

    return {
      codigoStatus: HttpStatus.INTERNAL_SERVER_ERROR,
      erro: 'Internal Server Error',
      mensagem: 'Erro interno do servidor',
    };
  }

  private resolverHttpException(excecao: HttpException): ExcecaoResolvida {
    const codigoStatus = excecao.getStatus();
    const resposta = excecao.getResponse();

    if (typeof resposta === 'string') {
      return {
        codigoStatus,
        erro: HttpStatus[codigoStatus] ?? 'Erro',
        mensagem: resposta,
      };
    }

    if (typeof resposta === 'object' && resposta !== null) {
      const obj = resposta as Record<string, unknown>;
      return {
        codigoStatus,
        erro: (obj.error as string) ?? HttpStatus[codigoStatus] ?? 'Erro',
        mensagem: (obj.message as string | string[]) ?? excecao.message,
      };
    }

    return {
      codigoStatus,
      erro: HttpStatus[codigoStatus] ?? 'Erro',
      mensagem: excecao.message,
    };
  }

  private resolverErroQueryFalha(excecao: QueryFailedError): ExcecaoResolvida {
    if (this.ehViolacaoRestricao(excecao.message)) {
      return {
        codigoStatus: HttpStatus.CONFLICT,
        erro: 'Conflict',
        mensagem: 'Violação de restrição de integridade',
      };
    }

    return {
      codigoStatus: HttpStatus.INTERNAL_SERVER_ERROR,
      erro: 'Internal Server Error',
      mensagem: 'Erro interno do servidor',
    };
  }

  private ehViolacaoRestricao(mensagem: string): boolean {
    return this.PADROES_VIOLACAO_RESTRICAO.some((padrao) => padrao.test(mensagem));
  }

  private registrarErro(excecao: unknown, codigoStatus: number, request: unknown): void {
    const { httpAdapter } = this.httpAdapterHost;
    const metodo = httpAdapter.getRequestMethod(request);
    const caminho = httpAdapter.getRequestUrl(request);
    const contexto = `${metodo} ${caminho}`;

    if (codigoStatus >= 500) {
      const stack = excecao instanceof Error ? excecao.stack : String(excecao);
      this.logger.error(`[${codigoStatus}] ${contexto}`, stack);
    } else {
      const mensagem = excecao instanceof Error ? excecao.message : String(excecao);
      this.logger.warn(`[${codigoStatus}] ${contexto} — ${mensagem}`);
    }
  }
}
