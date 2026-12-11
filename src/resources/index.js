const defaults = {
  // role -> allowed actions. super_admin is deliberately absent: the platform admin manages branches, never branch data.
  permissions: {
    list: ['branch_admin', 'agent', 'viewer'],
    read: ['branch_admin', 'agent', 'viewer'],
    create: ['branch_admin', 'agent'],
    update: ['branch_admin', 'agent'],
    delete: ['branch_admin'],
  },
};
module.exports = ['properties', 'listings', 'clients', 'inquiries', 'agreements', 'payments']
  .map((n) => ({ ...defaults, ...require(`./${n}`) }));