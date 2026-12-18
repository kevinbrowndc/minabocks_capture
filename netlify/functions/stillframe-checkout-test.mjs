import handler from '../lib/stillframe-checkout-test.mjs';
export default handler;
export const config={path:'/stillframe/api/checkout-test',rateLimit:{windowLimit:75,windowSize:60,aggregateBy:['ip','domain']}};
