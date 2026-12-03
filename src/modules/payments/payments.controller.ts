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
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT token' })
@ApiBadGatewayResponse({ description: 'Upstream gateway error' })
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a payment with idempotency support' })
  @ApiCreatedResponse({
    description: 'Payment created or existing idempotent payment returned',
    type: PaymentResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  @ApiUnprocessableEntityResponse({ description: 'Unprocessable payment request' })
  create(@Body() dto: CreatePaymentDto) {
    return this.paymentsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List payments with pagination and filters' })
  @ApiOkResponse({
    description: 'Paginated payments list',
    type: PaginatedPaymentsResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(@Query() query: ListPaymentsQueryDto) {
    return this.paymentsService.findAll(query);
  }

  @Get('balance')
  @ApiOperation({ summary: 'Get gateway balance' })
  @ApiOkResponse({
    description: 'Gateway balance',
    type: GatewayBalanceResponseDto,
  })
  getGatewayBalance() {
    return this.paymentsService.getGatewayBalance();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment by id' })
  @ApiOkResponse({ description: 'Payment found', type: PaymentResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid payment id' })
  @ApiNotFoundResponse({ description: 'Payment not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.findOne(id);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel a payment when state transition is allowed' })
  @ApiOkResponse({ description: 'Payment canceled', type: PaymentResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid payment id' })
  @ApiNotFoundResponse({ description: 'Payment not found' })
  @ApiUnprocessableEntityResponse({
    description: 'Payment is in a final state and cannot be canceled',
  })
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.cancel(id);
  }
}
