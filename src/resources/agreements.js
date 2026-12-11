module.exports = {
  path: 'agreements', table: 'agreements', tag: 'Agreements', singular: 'agreement',
  fields: {
    listing_id: { type: 'uuid', required: true },
    client_id: { type: 'uuid', required: true },
    agreement_type: { type: 'enum', values: ['rent', 'sale'], required: true },
    start_date: { type: 'date', required: true, example: '01/01/2027' },
    end_date: { type: 'date', nullable: true, example: '31/12/2027' },
    amount: { type: 'money', required: true, description: 'Monthly rent or total sale price, in rupees', example: 25000 },
    status: { type: 'enum', values: ['draft', 'active', 'completed', 'cancelled'] },
  },
  filters: {
    agreement_type: { type: 'string', column: 'agreement_type' },
    status: { type: 'string', column: 'status' },
    client_id: { type: 'uuid', column: 'client_id' },
    listing_id: { type: 'uuid', column: 'listing_id' },
    starts_from: { type: 'date', column: 'start_date', op: '>=' },
    starts_to: { type: 'date', column: 'start_date', op: '<=' },
  },
  search: [],
  sortable: ['created_at', 'start_date', 'amount', 'status'],
  sortAlias: { amount: 'amount_paise' },
};