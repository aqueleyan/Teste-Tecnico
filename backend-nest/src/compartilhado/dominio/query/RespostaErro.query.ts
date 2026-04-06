import { ApiProperty } from '@nestjs/swagger';

export class RespostaErro {
  @ApiProperty({ example: 404, description: 'Código de status HTTP' })
  codigoStatus: number;

  @ApiProperty({ example: 'Not Found', description: 'Categoria do erro' })
  erro: string;

  @ApiProperty({
    example: 'Veículo com placa ABC1234 não encontrado',
    description: 'Mensagem descritiva do erro. Array quando originado de validação de campos',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  mensagem: string | string[];

  @ApiProperty({ example: '/v1/debitos/veiculo/ABC1234', description: 'Caminho da requisição' })
  caminho: string;

  @ApiProperty({ example: 'GET', description: 'Método HTTP da requisição' })
  metodo: string;

  @ApiProperty({ example: '2026-04-05T12:00:00.000Z', description: 'Momento em que o erro ocorreu' })
  timestamp: string;
}
