import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { GatewayBalanceResponseDto } from './dto/gateway-balance-response.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import {
  PaginatedPaymentsResponseDto,
  PaymentResponseDto,
} from './dto/payment-response.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@ApiBearerAuth('JWT-auth')
@ApiUnauthorizedResponse({ description: 'Token JWT ausente ou invalido' })
@ApiBadGatewayResponse({ description: 'Erro ao comunicar com o gateway de pagamento' })
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiOperation({
    summary: 'Criar pagamento',
    description:
      'Cria um pagamento no sandbox Juntos Se Faz. O campo idempotencyKey evita cobranca duplicada: se a mesma chave for enviada novamente, a API retorna o pagamento ja existente.',
  })
  @ApiCreatedResponse({
    description: 'Pagamento criado ou pagamento idempotente existente retornado',
    type: PaymentResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Payload invalido' })
  @ApiUnprocessableEntityResponse({ description: 'Requisicao de pagamento nao processavel' })
  create(@Body() dto: CreatePaymentDto) {
    return this.paymentsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar pagamentos',
    description:
      'Lista pagamentos com paginacao e filtros opcionais por status, metodo de pagamento e referencia do pedido.',
  })
  @ApiOkResponse({
    description: 'Lista paginada de pagamentos',
    type: PaginatedPaymentsResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Parametros de consulta invalidos' })
  findAll(@Query() query: ListPaymentsQueryDto) {
    return this.paymentsService.findAll(query);
  }

  @Get('balance')
  @ApiOperation({
    summary: 'Consultar saldo no gateway',
    description: 'Consulta o saldo disponivel no sandbox Juntos Se Faz.',
  })
  @ApiOkResponse({
    description: 'Saldo retornado pelo gateway',
    type: GatewayBalanceResponseDto,
  })
  getGatewayBalance() {
    return this.paymentsService.getGatewayBalance();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar pagamento por ID',
    description:
      'Busca um pagamento local por UUID. Quando o pagamento ainda nao esta em estado final e possui externalId, a API sincroniza o status com o gateway antes de responder.',
  })
  @ApiOkResponse({ description: 'Pagamento encontrado', type: PaymentResponseDto })
  @ApiBadRequestResponse({ description: 'ID de pagamento invalido' })
  @ApiNotFoundResponse({ description: 'Pagamento nao encontrado' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.findOne(id);
  }

  @Post(':id/cancel')
  @ApiOperation({
    summary: 'Cancelar pagamento',
    description:
      'Solicita cancelamento/estorno de um pagamento nao final. Pagamentos em estado final (PAID, FAILED, CANCELED, EXPIRED) nao podem ser cancelados.',
  })
  @ApiOkResponse({ description: 'Pagamento cancelado com sucesso', type: PaymentResponseDto })
  @ApiBadRequestResponse({ description: 'ID de pagamento invalido' })
  @ApiNotFoundResponse({ description: 'Pagamento nao encontrado' })
  @ApiUnprocessableEntityResponse({
    description: 'Pagamento em estado final nao pode ser cancelado',
  })
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.cancel(id);
  }
}
