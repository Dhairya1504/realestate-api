module.exports = {
  path: 'clients', table: 'clients', tag: 'Clients', singular: 'client',
  fields: {
    full_name: { type: 'string', min: 2, max: 150, required: true, example: 'Rohan Mehta' },
    email: { type: 'email', nullable: true },
    phone: { type: 'phone', required: true },
    client_type: { type: 'enum', values: ['buyer', 'tenant', 'owner', 'seller'], required: true },
    city: { type: 'string', max: 100, nullable: true },
    notes: { type: 'text', nullable: true },
  },
  filters: {
    client_type: { type: 'string', column: 'client_type' },
    city: { type: 'string', column: 'city' },
  },
  search: ['full_name', 'email', 'phone'],
  sortable: ['created_at', 'full_name', 'city'],
};