import { DebitoService } from './Debito.service';
import { Debito } from 'src/debito/dominio/entity/Debito.entity';
import { TipoDebito } from 'src/debito/dominio/enuns/TipoDebito.enum';
import { StatusDebito } from 'src/debito/dominio/enuns/StatusDebito.enum';

function criarDebito(parcial: Partial<Debito> = {}): Debito {
  return {
    id: 1,
    tipo: TipoDebito.IPVA,
    descricao: 'Débito de teste',
    valor: 1000,
    percentualMulta: 0,
    percentualJuros: 0,
    vencimento: '2026-12-31',
    status: StatusDebito.PENDENTE,
    veiculoId: 1,
    ...parcial,
  } as Debito;
}

describe('DebitoService', () => {
  const service = new DebitoService(null as any, null as any);

  describe('calcularTotais', () => {
    describe('quando não há acréscimos', () => {
      it('deve retornar valorMulta e valorJuros zerados quando ambos percentuais são zero', () => {
        const debito = criarDebito({ valor: 1000 });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toEqual(0);
        expect(resultado.valorJuros).toEqual(0);
        expect(resultado.valorTotal).toEqual(1000);
      });
    });

    describe('quando há apenas multa', () => {
      it('deve calcular somente a multa quando percentualJuros é zero', () => {
        const debito = criarDebito({ percentualMulta: 10 });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toEqual(100);
        expect(resultado.valorJuros).toEqual(0);
        expect(resultado.valorTotal).toEqual(1100);
      });
    });

    describe('quando há apenas juros', () => {
      it('deve calcular somente os juros quando percentualMulta é zero', () => {
        const debito = criarDebito({ percentualJuros: 5 });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toEqual(0);
        expect(resultado.valorJuros).toEqual(50);
        expect(resultado.valorTotal).toEqual(1050);
      });
    });

    describe('quando há multa e juros', () => {
      it('deve calcular multa e juros quando ambos percentuais são positivos', () => {
        const debito = criarDebito({ percentualMulta: 10, percentualJuros: 5 });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toEqual(100);
        expect(resultado.valorJuros).toEqual(50);
        expect(resultado.valorTotal).toEqual(1150);
      });
    });

    describe('casos limítrofes', () => {
      it('deve retornar todos os valores zerados quando o valor base é zero', () => {
        const debito = criarDebito({ valor: 0, percentualMulta: 10, percentualJuros: 5 });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toEqual(0);
        expect(resultado.valorJuros).toEqual(0);
        expect(resultado.valorTotal).toEqual(0);
      });

      it('deve calcular corretamente com percentuais fracionários', () => {
        const debito = criarDebito({ percentualMulta: 2.5, percentualJuros: 1.75 });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toEqual(25);
        expect(resultado.valorJuros).toEqual(17.5);
        expect(resultado.valorTotal).toEqual(1042.5);
      });

      it('deve calcular corretamente com valores elevados', () => {
        const debito = criarDebito({
          valor: 999999.99,
          percentualMulta: 25,
          percentualJuros: 15,
        });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toBeCloseTo(249999.9975, 2);
        expect(resultado.valorJuros).toBeCloseTo(149999.9985, 2);
        expect(resultado.valorTotal).toBeCloseTo(1399999.986, 2);
      });

      it('deve calcular corretamente com valor em centavos', () => {
        const debito = criarDebito({
          valor: 0.01,
          percentualMulta: 10,
          percentualJuros: 5,
        });

        const resultado = service.calcularTotais(debito);

        expect(resultado.valorMulta).toBeCloseTo(0.001, 4);
        expect(resultado.valorJuros).toBeCloseTo(0.0005, 4);
        expect(resultado.valorTotal).toBeCloseTo(0.0115, 4);
      });
    });

    describe('integridade estrutural', () => {
      it('deve preservar todos os campos originais do débito no resultado', () => {
        const debito = criarDebito({
          id: 42,
          tipo: TipoDebito.MULTA,
          descricao: 'Excesso de velocidade',
          valor: 500,
          percentualMulta: 20,
          percentualJuros: 10,
          vencimento: '2025-06-15',
          status: StatusDebito.VENCIDO,
          veiculoId: 7,
        });

        const resultado = service.calcularTotais(debito);

        expect(resultado).toMatchObject({
          id: 42,
          tipo: TipoDebito.MULTA,
          descricao: 'Excesso de velocidade',
          valor: 500,
          percentualMulta: 20,
          percentualJuros: 10,
          vencimento: '2025-06-15',
          status: StatusDebito.VENCIDO,
          veiculoId: 7,
        });
      });

      it.each(Object.values(TipoDebito))(
        'deve calcular corretamente para o tipo %s',
        (tipo) => {
          const debito = criarDebito({ tipo, percentualMulta: 10, percentualJuros: 5 });

          const resultado = service.calcularTotais(debito);

          expect(resultado.valorMulta).toEqual(100);
          expect(resultado.valorJuros).toEqual(50);
          expect(resultado.valorTotal).toEqual(1150);
          expect(resultado.tipo).toEqual(tipo);
        },
      );
    });
  });
});
