module.exports = {
  path: 'inquiries', table: 'inquiries', tag: 'Inquiries', singular: 'inquiry',
  fields: {
    client_id: { type: 'uuid', required: true },
    listing_id: { type: 'uuid', required: true },
    assigned_agent_id: { type: 'uuid', nullable: true, description: 'Must be a user of your own branch' },
    message: { type: 'text', nullable: true },
    status: { type: 'enum', values: ['new', 'contacted', 'visit_scheduled', 'closed'] },
    visit_on: { type: 'date', nullable: true },
  },
  filters: {
    status: { type: 'string', column: 'status' },
    client_id: { type: 'uuid', column: 'client_id' },
    listing_id: { type: 'uuid', column: 'listing_id' },
    assigned_agent_id: { type: 'uuid', column: 'assigned_agent_id' },
  },
  search: ['message'],
  sortable: ['created_at', 'status', 'visit_on'],
};