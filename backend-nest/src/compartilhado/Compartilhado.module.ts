import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { TratamentoGlobalExcecoesFilter } from './filtros/TratamentoGlobalExcecoes.filter';

@Module({
  providers: [
    {
      provide: APP_FILTER,
      useClass: TratamentoGlobalExcecoesFilter,
    },
  ],
})
export class CompartilhadoModule {}
