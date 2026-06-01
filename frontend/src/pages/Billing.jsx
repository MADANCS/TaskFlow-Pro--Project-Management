import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Check, Zap, Crown, ShieldCheck, CreditCard, Loader2, 
  ArrowRight, History, Info, AlertTriangle, ExternalLink,
  ChevronDown, ChevronUp, CheckCircle2, Users, BarChart3
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const Billing = () => {
  const { subscription, refreshSubscription } = useAuth();
  const [processingPlan, setProcessingPlan] = useState(null);
  const [activeTab, setActiveTab] = useState('plans'); // 'plans' | 'history'
  const [expandedFaq, setExpandedFaq] = useState(null);
  const { addToast } = useToast();
  const user = api.getUser();
  const loading = !subscription;

  const [showSuccess, setShowSuccess] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchTransactions = useCallback(async () => {
    if (!user?.id) return;
    setLoadingHistory(true);
    try {
      const data = await api.getUserTransactions(user.id);
      setTransactions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchTransactions();
    }
  }, [activeTab, fetchTransactions]);

  const handleUpgrade = async (plan, amount) => {
    if (!window.Razorpay) {
      addToast('Razorpay SDK failed to load. Please refresh the page.', 'error');
      return;
    }
    setProcessingPlan(plan);
    try {
      const [{ razorpayKeyId }, order] = await Promise.all([
        api.getPaymentConfig(),
        api.createRazorpayOrder(user.id, plan, amount)
      ]);
      
      const options = {
        key: razorpayKeyId,
        amount: order.amount,
        currency: order.currency,
        name: "TaskFlow Pro",
        description: `Upgrade to ${plan} Plan`,
        image: "https://cdn-icons-png.flaticon.com/512/3665/3665923.png",
        order_id: order.id,
        handler: async (response) => {
          try {
            const verification = await api.verifyRazorpayPayment({
              ...response,
              userId: user.id
            });
            
            if (verification.success) {
              // The backend returns the full subscription object
              await refreshSubscription(user.id);
              setShowSuccess(true);
              // Refresh history in background
              fetchTransactions();
              setTimeout(() => setShowSuccess(false), 8000);
              addToast(`Welcome to ${plan}! Your features are now unlocked. ✨`, 'success');
            } else {
              addToast('Payment verification failed.', 'error');
            }
          } catch (err) {
            addToast('Payment verification error. Contact support.', 'error');
          } finally {
            setProcessingPlan(null);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessingPlan(null);
          }
        },
        prefill: { name: user.name, email: user.email },
        theme: { color: "#6C5CE7" }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response){
        addToast(response.error.description, 'error');
        setProcessingPlan(null);
      });
      rzp.open();
      
    } catch (err) {
      addToast('Failed to initialize payment', 'error');
      setProcessingPlan(null);
    }
  };


  const plans = [
    {
      name: 'Free', price: '₹0', amount: 0,
      description: 'Ideal for individuals and small side projects.',
      features: ['Up to 3 Projects', '10 Tasks per Project', 'Basic Analytics'],
      buttonText: 'Current Plan',
      isCurrent: subscription?.plan === 'Free' || !subscription?.plan,
      icon: <Zap size={24} className="text-secondary" />,
    },
    {
      name: 'Starter', price: '₹499', amount: 499,
      description: 'For students and freelancers starting out.',
      features: ['Up to 10 Projects', '50 Tasks per Project', 'Priority Support'],
      buttonText: 'Get Starter',
      isCurrent: subscription?.plan === 'Starter' && subscription?.status === 'active',
      icon: <Zap size={24} style={{ color: '#a29bfe' }} />,
    },
    {
      name: 'Basic', price: '₹899', amount: 899,
      description: 'Perfect for small teams and organized individuals.',
      features: ['Up to 25 Projects', 'Unlimited Tasks', 'Custom Tags'],
      buttonText: 'Get Basic',
      isCurrent: subscription?.plan === 'Basic' && subscription?.status === 'active',
      icon: <CheckCircle2 size={24} style={{ color: '#0984E3' }} />,
    },
    {
      name: 'Pro', price: '₹1499', amount: 1499,
      description: 'Best for professional teams and growing startups.',
      features: ['Unlimited Projects', 'Unlimited Tasks', 'AI Assistant', 'Real-time Analytics'],
      buttonText: 'Upgrade to Pro',
      isCurrent: subscription?.plan === 'Pro' && subscription?.status === 'active',
      featured: true,
      icon: <Crown size={24} style={{ color: '#FDCB6E' }} />,
    },
    {
      name: 'Team', price: '₹2499', amount: 2499,
      description: 'Collaborate effectively with your entire department.',
      features: ['Up to 20 Members', 'Shared Workspaces', 'Admin Tools'],
      buttonText: 'Get Team',
      isCurrent: subscription?.plan === 'Team' && subscription?.status === 'active',
      icon: <Users size={24} style={{ color: '#6C5CE7' }} />,
    },
    {
      name: 'Business', price: '₹3499', amount: 3499,
      description: 'Scale your business with advanced management features.',
      features: ['Unlimited Members', 'Resource Management', 'API Access'],
      buttonText: 'Get Business',
      isCurrent: subscription?.plan === 'Business' && subscription?.status === 'active',
      icon: <BarChart3 size={24} style={{ color: '#E84393' }} />,
    },
    {
      name: 'Enterprise', price: '₹4999', amount: 4999,
      description: 'Custom solutions for large scale organizations.',
      features: ['SLA Guarantee', 'Dedicated Manager', 'Advanced Security'],
      buttonText: 'Contact Sales',
      isCurrent: subscription?.plan === 'Enterprise' && subscription?.status === 'active',
      icon: <ShieldCheck size={24} style={{ color: '#00B894' }} />,
    },
    {
      name: 'Ultimate', price: '₹9999', amount: 9999,
      description: 'The complete suite for global enterprises.',
      features: ['Everything Unlimited', 'Global Deployment', 'On-premise option'],
      buttonText: 'Get Ultimate',
      isCurrent: subscription?.plan === 'Ultimate' && subscription?.status === 'active',
      icon: <Crown size={24} style={{ color: '#E17055' }} />,
    }
  ];

  const faqs = [
    { q: "Can I cancel my subscription anytime?", a: "Yes, you can cancel your subscription at any time from the billing settings. You will continue to have access until the end of your current billing period." },
    { q: "Do you offer refunds?", a: "We offer a 7-day money-back guarantee for our Pro plan. If you're not satisfied, please contact our support team." },
    { q: "What happens if I exceed my task limit on the Free plan?", a: "You'll be notified when you reach 80% of your limit. Once exceeded, you'll need to upgrade to Pro to add more tasks." }
  ];

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <Loader2 className="animate-spin text-accent-primary" size={40} />
    </div>
  );

  return (
    <div className="billing-container p-2xl max-w-7xl mx-auto relative">
      <AnimatePresence>
        {showSuccess && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl rounded-2xl overflow-hidden"
          >
            {/* Animated Celebration Background */}
            <div className="absolute inset-0 pointer-events-none">
              {[...Array(20)].map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ 
                    top: '100%', 
                    left: `${Math.random() * 100}%`,
                    scale: Math.random() * 0.5 + 0.5,
                    rotate: 0
                  }}
                  animate={{ 
                    top: '-20%', 
                    rotate: 360,
                    x: (Math.random() - 0.5) * 200 
                  }}
                  transition={{ 
                    duration: Math.random() * 2 + 3, 
                    repeat: Infinity,
                    delay: Math.random() * 5
                  }}
                  className="absolute text-2xl"
                >
                  {['✨', '💎', '🚀', '👑', '🎉'][Math.floor(Math.random() * 5)]}
                </motion.div>
              ))}
            </div>

            <motion.div 
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center p-3xl bg-glass-strong border-accent rounded-3xl shadow-2xl max-w-md relative z-10 mx-4"
              style={{ background: 'linear-gradient(135deg, rgba(108, 92, 231, 0.2), rgba(0, 0, 0, 0.8))' }}
            >
              <div className="w-24 h-24 bg-success/20 text-success rounded-full flex items-center justify-center mx-auto mb-xl border border-success/30 shadow-glow-success">
                <Crown size={56} className="animate-bounce" />
              </div>
              <h2 className="text-4xl font-black mb-md bg-gradient-to-r from-white to-accent-primary bg-clip-text text-transparent">
                PRO UNLOCKED
              </h2>
              <p className="text-secondary mb-2xl text-lg">
                Your account has been successfully upgraded. Welcome to the elite tier of productivity!
              </p>
              <div className="flex flex-col gap-md">
                <button className="btn btn-primary btn-lg w-full shadow-lg" onClick={() => setShowSuccess(false)}>
                  Let's Get Started!
                </button>
                <p className="text-tertiary text-xs">A confirmation email has been sent to your inbox.</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="page-header mb-3xl">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Billing & Plans</h2>
          <p className="page-header-subtitle">Choose the perfect plan for your productivity workflow</p>
        </div>

        <div className="flex gap-sm">
          <button 
            className={`btn btn-sm ${activeTab === 'plans' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('plans')}
          >
            Subscription Plans
          </button>
          <button 
            className={`btn btn-sm ${activeTab === 'history' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('history')}
          >
            Billing History
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'plans' ? (
          <motion.div
            key="plans"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
          >
            {/* Current Plan Summary */}
            <div className="grid grid-cols-2 gap-xl mb-3xl">
              <div className="chart-card p-xl flex items-center justify-between border-accent" style={{ background: 'var(--bg-glass-strong)' }}>
                <div className="flex items-center gap-xl">
                  <div className="stat-card-icon" style={{ background: 'var(--accent-primary)', color: 'white', width: 56, height: 56 }}>
                    {subscription?.plan === 'Pro' ? <Crown /> : subscription?.plan === 'Enterprise' ? <ShieldCheck /> : <Zap />}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Current Plan: {subscription?.plan || 'Free'}</h3>
                    <p className="text-secondary text-sm">
                      {subscription?.status === 'active' && subscription?.currentPeriodEnd
                        ? `Subscription is active until ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                        : subscription?.plan === 'Free' || !subscription?.plan
                          ? 'Free limited version — upgrade to unlock all features.'
                          : 'Subscription is active.'}
                    </p>
                  </div>
                </div>
                {subscription?.status === 'active' && (
                  <div className="badge badge-success flex items-center gap-xs">
                    <CheckCircle2 size={14} /> Active
                  </div>
                )}
              </div>

              <div className="chart-card p-xl" style={{ background: 'var(--bg-glass-strong)' }}>
                <div className="flex justify-between items-center mb-md">
                  <h4 className="font-bold text-sm uppercase tracking-wider text-tertiary">Usage Tracker</h4>
                  <span className="text-xs text-secondary">{subscription?.plan === 'Free' ? '3 Project Limit' : 'Unlimited Projects'}</span>
                </div>
                <div className="flex flex-col gap-sm">
                  <div className="flex justify-between text-xs mb-1">
                    <span>Project Creation</span>
                    <span className="font-bold">{(subscription?.plan === 'Free') ? '1 / 3' : 'Active'}</span>
                  </div>
                  <div className="progress-bar" style={{ height: 6, background: 'var(--border-primary)', borderRadius: 3 }}>
                    <div 
                      className="progress-fill" 
                      style={{ 
                        width: subscription?.plan === 'Free' ? '33%' : '100%', 
                        height: '100%', 
                        background: 'var(--accent-primary)', 
                        borderRadius: 3 
                      }} 
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing Grid - Adjusted for 8 plans */}
            <div className="grid grid-cols-4 gap-xl mb-3xl">
              {plans.map((plan, idx) => (
                <motion.div 
                  key={plan.name}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className={`chart-card relative flex flex-col group ${plan.featured ? 'border-accent shadow-glow' : ''}`}
                  style={{ 
                    padding: 'var(--space-xl)', 
                    background: plan.featured ? 'rgba(108, 92, 231, 0.08)' : 'var(--bg-glass)',
                    transform: plan.featured ? 'scale(1.05)' : 'none',
                    zIndex: plan.featured ? 10 : 1
                  }}
                >
                  {plan.featured && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-accent-primary text-white text-xs font-bold px-md py-xs rounded-full shadow-lg">
                      MOST POPULAR
                    </div>
                  )}
                  
                  <div className="mb-xl">
                    <div className="flex items-center gap-sm mb-sm">
                      <span className="p-sm rounded-lg bg-glass-strong group-hover:scale-110 transition-transform">
                        {plan.icon}
                      </span>
                      <h3 className="font-bold text-xl">{plan.name}</h3>
                    </div>
                    <p className="text-secondary text-xs leading-relaxed">{plan.description}</p>
                  </div>

                  <div className="mb-2xl">
                    <div className="flex items-baseline gap-xs">
                      <span className="text-4xl font-extrabold tracking-tighter">{plan.price}</span>
                      <span className="text-secondary font-medium">/month</span>
                    </div>
                  </div>

                  <div className="flex-1 mb-2xl">
                    <p className="font-bold text-xs mb-lg uppercase tracking-widest text-tertiary">Key Features</p>
                    <ul className="flex flex-col gap-md">
                      {plan.features.map(feat => (
                        <li key={feat} className="flex items-start gap-sm text-sm">
                          <Check size={16} className="text-success mt-0.5 shrink-0" />
                          <span className="text-secondary group-hover:text-primary transition-colors">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button 
                    className={`btn w-full btn-lg ${plan.isCurrent ? 'btn-neutral' : plan.featured ? 'btn-primary' : 'btn-outline'} group-hover:shadow-lg transition-all`}
                    disabled={plan.isCurrent || (processingPlan === plan.name) || plan.name === 'Enterprise'}
                    onClick={() => handleUpgrade(plan.name, plan.amount)}
                  >
                    {processingPlan === plan.name ? (
                      <div className="flex items-center justify-center gap-sm">
                        <Loader2 className="animate-spin" size={20} />
                        Processing...
                      </div>
                    ) : plan.isCurrent ? 'Current Plan' : plan.buttonText}
                  </button>
                </motion.div>
              ))}
            </div>

            {/* Comparison Summary */}
            <div className="chart-card p-2xl mb-3xl">
              <h4 className="font-bold mb-xl flex items-center gap-sm">
                <Info size={18} className="text-accent" />
                Frequently Asked Questions
              </h4>
              <div className="grid grid-cols-1 gap-md">
                {faqs.map((faq, i) => (
                  <div 
                    key={i} 
                    className="border-b border-primary pb-md cursor-pointer"
                    onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  >
                    <div className="flex justify-between items-center mb-xs">
                      <span className="font-semibold text-sm">{faq.q}</span>
                      {expandedFaq === i ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                    {expandedFaq === i && (
                      <motion.p 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="text-secondary text-xs leading-relaxed"
                      >
                        {faq.a}
                      </motion.p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="history"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="chart-card overflow-hidden"
          >
            {transactions.length === 0 && !loadingHistory ? (
              <div className="p-3xl text-center">
                <History size={64} className="mx-auto mb-xl text-tertiary opacity-20" />
                <h3 className="font-bold text-2xl mb-md">No transactions yet</h3>
                <p className="text-secondary text-sm max-w-sm mx-auto mb-2xl">
                  Your billing journey starts here. Once you upgrade or change plans, all your invoices will appear in this list.
                </p>
                <button className="btn btn-primary btn-sm px-xl" onClick={() => setActiveTab('plans')}>
                  Explore Plans
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-glass-strong text-tertiary uppercase text-xs font-bold border-b border-primary">
                    <tr>
                      <th className="px-xl py-xl">Date</th>
                      <th className="px-xl py-xl">Plan / Service</th>
                      <th className="px-xl py-xl">Ref ID</th>
                      <th className="px-xl py-xl">Status</th>
                      <th className="px-xl py-xl text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-primary">
                    {loadingHistory ? (
                      [...Array(3)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td colSpan="5" className="px-xl py-lg">
                            <div className="h-10 bg-primary/20 rounded-lg"></div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      transactions.map((tx) => (
                        <tr key={tx._id} className="hover:bg-glass transition-colors">
                          <td className="px-xl py-xl font-medium">
                            {new Date(tx.updatedAt || Date.now()).toLocaleDateString('en-IN', {
                              day: '2-digit', month: 'short', year: 'numeric'
                            })}
                          </td>
                          <td className="px-xl py-xl">
                            <div className="flex items-center gap-sm">
                              <div className={`p-xs rounded bg-glass border border-primary`}>
                                {tx.plan === 'Pro' ? <Crown size={14} className="text-warning" /> : <Zap size={14} className="text-accent" />}
                              </div>
                              <span className="font-bold">TaskFlow {tx.plan}</span>
                            </div>
                          </td>
                          <td className="px-xl py-xl text-xs text-tertiary font-mono">
                            {tx.paymentReference || 'N/A'}
                          </td>
                          <td className="px-xl py-xl">
                            <div className={`badge ${tx.status === 'active' ? 'badge-success' : 'badge-neutral'} badge-sm`}>
                              {tx.status}
                            </div>
                          </td>
                          <td className="px-xl py-xl text-right">
                            <button className="btn btn-ghost btn-xs text-accent">
                              Invoice <ExternalLink size={12} className="ml-1" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-3xl grid grid-cols-2 gap-xl">
        <div className="chart-card p-xl flex items-center gap-xl hover:border-accent transition-colors cursor-pointer">
          <div className="stat-card-icon" style={{ width: 48, height: 48, background: 'var(--bg-glass-strong)' }}>
            <CreditCard />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-sm mb-0.5">Payment Methods</h4>
            <p className="text-secondary text-xs">Manage your cards and saved methods</p>
          </div>
          <ArrowRight size={16} className="text-tertiary" />
        </div>
        
        <div className="chart-card p-xl flex items-center gap-xl hover:border-accent transition-colors cursor-pointer">
          <div className="stat-card-icon" style={{ width: 48, height: 48, background: 'var(--bg-glass-strong)' }}>
            <AlertTriangle />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-sm mb-0.5">Cancel Subscription</h4>
            <p className="text-secondary text-xs">Manage or cancel your current plan</p>
          </div>
          <ArrowRight size={16} className="text-tertiary" />
        </div>
      </div>

      <div className="mt-2xl text-center text-xs text-tertiary flex items-center justify-center gap-sm">
        <ShieldCheck size={14} className="text-success" />
        Payments are secured with 256-bit encryption by Razorpay. 
        <a href="#" className="flex items-center gap-xs text-accent hover:underline ml-sm">
          Privacy Policy <ExternalLink size={10} />
        </a>
      </div>
    </div>
  );
};

export default Billing;
