module.exports = {
  path: 'payments', table: 'payments', tag: 'Payments', singular: 'payment',
  fields: {
    agreement_id: { type: 'uuid', required: true },
    payment_type: { type: 'enum', values: ['rent', 'deposit', 'token', 'installment', 'brokerage'], required: true },
    amount: { type: 'money', required: true, example: 25000 },
    paid_on: { type: 'date', required: true, example: '05/01/2027' },
    method: { type: 'enum', values: ['upi', 'bank_transfer', 'cheque', 'cash'], required: true },
    reference_no: { type: 'string', max: 60, nullable: true },
  },
  filters: {
    agreement_id: { type: 'uuid', column: 'agreement_id' },
    payment_type: { type: 'string', column: 'payment_type' },
    method: { type: 'string', column: 'method' },
    paid_from: { type: 'date', column: 'paid_on', op: '>=' },
    paid_to: { type: 'date', column: 'paid_on', op: '<=' },
    min_amount: { type: 'money', column: 'amount_paise', op: '>=' },
    max_amount: { type: 'money', column: 'amount_paise', op: '<=' },
  },
  search: ['reference_no'],
  sortable: ['created_at', 'paid_on', 'amount'],
  sortAlias: { amount: 'amount_paise' },
};