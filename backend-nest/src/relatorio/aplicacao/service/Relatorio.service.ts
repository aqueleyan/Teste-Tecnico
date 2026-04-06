import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Debito } from 'src/debito/dominio/entity/Debito.entity';
import { StatusDebito } from 'src/debito/dominio/enuns/StatusDebito.enum';
import {
  ItemRelatorioInadimplenciaQuery,
  RelatorioInadimplenciaQuery,
} from 'src/relatorio/dominio/query/RelatorioInadimplencia.query';

@Injectable()
export class RelatorioService {
  constructor(
    @InjectRepository(Debito)
    private readonly debitoRepository: Repository<Debito>,
  ) {}

  async inadimplencia(): Promise<RelatorioInadimplenciaQuery> {
    const debitosVencidos = await this.debitoRepository.find({
      where: { status: StatusDebito.VENCIDO },
      relations: ['veiculo'],
    });

    const agrupado = new Map<number, ItemRelatorioInadimplenciaQuery>();

    for (const debito of debitosVencidos) {
      const valorTotal =
        debito.valor +
        debito.valor * (debito.percentualMulta / 100) +
        debito.valor * (debito.percentualJuros / 100);

      const item = agrupado.get(debito.veiculoId);

      if (item) {
        item.totalDebitosVencidos += 1;
        item.valorTotalVencido += valorTotal;
      } else {
        agrupado.set(debito.veiculoId, {
          placa: debito.veiculo!.placa,
          proprietario: debito.veiculo!.proprietario,
          modelo: debito.veiculo!.modelo,
          totalDebitosVencidos: 1,
          valorTotalVencido: valorTotal,
        });
      }
    }

    const veiculos = [...agrupado.values()].sort(
      (a, b) => b.valorTotalVencido - a.valorTotalVencido,
    );

    return {
      veiculos,
      totalVeiculos: veiculos.length,
      valorTotalGeral: veiculos.reduce((soma, v) => soma + v.valorTotalVencido, 0),
    };
  }
}
