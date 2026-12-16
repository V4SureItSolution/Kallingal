// Bill.jsx
import React, { useState, useEffect, useRef } from 'react';
import api from '../utils/api';
import { formatDate, formatTime, formatDateTime, parseDateTime } from '../utils/dateUtils';

const Bill = () => {
  // State management
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [barcode, setBarcode] = useState('');

  // Bill information
  const [billNumber, setBillNumber] = useState('');
  const [currentDate, setCurrentDate] = useState('');
  const [currentTime, setCurrentTime] = useState('');

  // Customer information
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerGST, setCustomerGST] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerType, setCustomerType] = useState('external'); // 'internal' or 'external'

  // Vehicle information
  const [vehicleName, setVehicleName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');

  // Company information (from selected company)
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [showCompanySelector, setShowCompanySelector] = useState(false);

  // User information (bill created by)
  const [createdBy, setCreatedBy] = useState('');

  // Discount information
  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState('percentage'); // 'percentage' or 'fixed'
  const [manualDiscount, setManualDiscount] = useState(false); // Track if discount is manually set

  // Tax information
  const [tax, setTax] = useState(0);
  const [taxType, setTaxType] = useState('percentage'); // 'percentage' or 'fixed'

  // Payment information
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentStatus, setPaymentStatus] = useState('pending');

  // Payment details for different methods
  const [cashReceived, setCashReceived] = useState(0);
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolderName, setCardHolderName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [bankName, setBankName] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');

  // UI states
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [billSaved, setBillSaved] = useState(false);
  const [showPaymentDetails, setShowPaymentDetails] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [lastGeneratedBill, setLastGeneratedBill] = useState(null);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [savedBillId, setSavedBillId] = useState(null);
  const [fetchingCustomer, setFetchingCustomer] = useState(false);

  // Shop details (will be overridden by selected company)
  const defaultShopDetails = {
    name: 'Kallingal Timbers & Furniture',
    address: 'EP 17/445B, THUVAKKAD, PATHAPPIRIYAM PO,',
    city: 'EDAVANNA, MANJERI, MALAPPURAM, KERALA 676123',
    phone: '',
    gst: '',
  };

  const [shopDetails, setShopDetails] = useState(defaultShopDetails);

  // Refs
  const billPaperRef = useRef(null);
  const downloadLinkRef = useRef(null);
  const resetBillFormRef = useRef(() => {});



  // Base styles (without dynamic values)
  const baseStyles = {
    container: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) 380px',
      gap: '18px',
      padding: '4px 4px 12px 4px',
      width: '100%',
      maxWidth: '100%',
      boxSizing: 'border-box',
      background: 'transparent',
      alignItems: 'start',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    leftWorkspace: {
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
      minWidth: 0,
      boxSizing: 'border-box',
    },
    card: {
      background: 'linear-gradient(145deg, #1e293b, #111827)',
      padding: '16px 18px',
      borderRadius: '12px',
      border: '1px solid #334155',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
      boxSizing: 'border-box',
      minWidth: 0,
    },
    headerRow: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '14px',
    },
    productPanelTitle: {
      margin: '0 0 6px 0',
      color: '#f8fafc',
      fontSize: '22px',
      fontWeight: '700',
      letterSpacing: '0.2px',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
    },
    headerMetaRow: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '8px',
      alignItems: 'center',
    },
    metaBadge: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      padding: '4px 10px',
      borderRadius: '6px',
      background: '#0f172a',
      border: '1px solid #334155',
      fontSize: '12px',
      color: '#cbd5e1',
    },
    cardTitle: {
      margin: '0 0 14px 0',
      color: '#f8fafc',
      fontSize: '15px',
      fontWeight: '700',
      paddingBottom: '10px',
      borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '8px',
    },
    toastContainer: {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      pointerEvents: 'none',
    },
    alert: {
      padding: '10px 16px',
      borderRadius: '8px',
      fontWeight: '600',
      fontSize: '13px',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
      pointerEvents: 'auto',
      maxWidth: '340px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      backdropFilter: 'blur(8px)',
      transition: 'all 0.2s ease',
    },
    alertError: {
      background: 'linear-gradient(135deg, #ef4444, #dc2626)',
      color: '#ffffff',
      border: '1px solid rgba(255, 255, 255, 0.2)',
    },
    alertSuccess: {
      background: 'linear-gradient(135deg, #10b981, #059669)',
      color: '#ffffff',
      border: '1px solid rgba(255, 255, 255, 0.2)',
    },
    searchGrid: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)',
      gap: '16px',
      alignItems: 'end',
    },
    searchBox: {
      position: 'relative',
      minWidth: 0,
    },
    searchLabel: {
      display: 'block',
      marginBottom: '6px',
      fontWeight: '600',
      color: '#94a3b8',
      fontSize: '11.5px',
      letterSpacing: '0.6px',
      textTransform: 'uppercase',
    },
    searchInputWrap: {
      position: 'relative',
      width: '100%',
    },
    searchInput: {
      width: '100%',
      height: '42px',
      padding: '8px 14px',
      background: '#0f172a',
      color: '#f8fafc',
      border: '1px solid #334155',
      borderRadius: '8px',
      fontSize: '14px',
      fontFamily: "'Inter', sans-serif",
      transition: 'all 0.2s ease',
      outline: 'none',
      boxSizing: 'border-box',
    },
    searchLoading: {
      position: 'absolute',
      right: '14px',
      top: '50%',
      transform: 'translateY(-50%)',
      color: '#60a5fa',
      fontSize: '12.5px',
      fontWeight: '600',
      pointerEvents: 'none',
    },
    barcodeGroup: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    },
    barcodeInput: {
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
    },
    barcodeField: {
      flex: 1,
      minWidth: 0,
      height: '42px',
      padding: '8px 14px',
      background: '#0f172a',
      color: '#f8fafc',
      border: '1px solid #334155',
      borderRadius: '8px',
      fontSize: '14px',
      fontFamily: "'Courier New', monospace",
      outline: 'none',
      transition: 'all 0.2s ease',
      boxSizing: 'border-box',
    },
    barcodeButton: {
      height: '42px',
      padding: '0 20px',
      background: 'linear-gradient(135deg, #10b981, #059669)',
      color: 'white',
      border: 'none',
      borderRadius: '8px',
      cursor: 'pointer',
      fontWeight: '600',
      fontSize: '14px',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      whiteSpace: 'nowrap',
      boxSizing: 'border-box',
      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)',
      transition: 'all 0.2s ease',
    },
    barcodeButtonDisabled: {
      background: '#475569',
      boxShadow: 'none',
      cursor: 'not-allowed',
      opacity: 0.6,
    },
    searchResults: {
      background: '#1e293b',
      border: '1px solid #475569',
      borderRadius: '10px',
      maxHeight: '280px',
      overflowY: 'auto',
      marginTop: '4px',
      boxShadow: '0 15px 35px rgba(0, 0, 0, 0.75)',
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      width: '100%',
      zIndex: 1000,
      boxSizing: 'border-box',
    },
    searchResultItem: {
      padding: '11px 14px',
      borderBottom: '1px solid #334155',
      cursor: 'pointer',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '12px',
      transition: 'background 0.2s',
    },
    resultInfo: {
      flex: 1,
      minWidth: 0,
    },
    resultName: {
      fontWeight: '600',
      color: '#f8fafc',
      fontSize: '14px',
    },
    resultDetails: {
      fontSize: '12px',
      color: '#94a3b8',
      marginTop: '2px',
    },
    resultPrice: {
      fontWeight: '700',
      color: '#34d399',
      fontSize: '15px',
      whiteSpace: 'nowrap',
    },
    selectedItemsHeader: {
      display: 'grid',
      gridTemplateColumns: 'minmax(150px, 2fr) 95px 116px 100px 40px',
      gap: '12px',
      padding: '8px 14px',
      marginBottom: '8px',
      fontSize: '11px',
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: '0.6px',
      color: '#94a3b8',
      borderBottom: '1px solid #334155',
      alignItems: 'center',
    },
    noItems: {
      textAlign: 'center',
      color: '#94a3b8',
      padding: '32px 20px',
      fontSize: '14px',
      background: 'rgba(15, 23, 42, 0.5)',
      border: '1px dashed #334155',
      borderRadius: '10px',
      margin: 0,
    },
    selectedItemsList: {
      maxHeight: '340px',
      overflowY: 'auto',
    },
    selectedItem: {
      display: 'grid',
      gridTemplateColumns: 'minmax(150px, 2fr) 95px 116px 100px 40px',
      gap: '12px',
      padding: '11px 14px',
      background: '#0f172a',
      marginBottom: '8px',
      borderRadius: '10px',
      alignItems: 'center',
      border: '1px solid #334155',
      boxSizing: 'border-box',
    },
    itemInfo: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    },
    itemName: {
      fontWeight: '600',
      color: '#f8fafc',
      fontSize: '14px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    itemModel: {
      fontSize: '11.5px',
      color: '#94a3b8',
      marginTop: '2px',
    },
    itemPrice: {
      fontWeight: '600',
      color: '#cbd5e1',
      fontSize: '13.5px',
      textAlign: 'right',
      whiteSpace: 'nowrap',
    },
    itemTotal: {
      fontWeight: '700',
      color: '#34d399',
      fontSize: '14px',
      textAlign: 'right',
      whiteSpace: 'nowrap',
    },
    qtyStepper: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      justifySelf: 'center',
      background: '#1e293b',
      border: '1px solid #334155',
      borderRadius: '8px',
      padding: '3px',
      gap: '4px',
    },
    qtyBtnMinus: {
      width: '28px',
      height: '28px',
      borderRadius: '6px',
      border: 'none',
      background: '#334155',
      color: '#f8fafc',
      fontWeight: '700',
      fontSize: '15px',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
    qtyBtnPlus: {
      width: '28px',
      height: '28px',
      borderRadius: '6px',
      border: 'none',
      background: 'linear-gradient(135deg, #10b981, #059669)',
      color: '#ffffff',
      fontWeight: '700',
      fontSize: '15px',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
    qtyValue: {
      minWidth: '30px',
      textAlign: 'center',
      color: '#f8fafc',
      fontSize: '14px',
      fontWeight: '700',
      userSelect: 'none',
    },
    removeBtn: {
      background: 'rgba(239, 68, 68, 0.16)',
      color: '#f87171',
      border: '1px solid rgba(239, 68, 68, 0.35)',
      width: '32px',
      height: '32px',
      borderRadius: '8px',
      cursor: 'pointer',
      fontSize: '16px',
      fontWeight: '700',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      justifySelf: 'center',
    },
    darkFormGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: '14px',
    },
    darkFieldGroup: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    },
    darkFieldGroupSpan2: {
      display: 'flex',
      flexDirection: 'column',
      gridColumn: 'span 2',
      minWidth: 0,
    },
    darkLabel: {
      display: 'block',
      fontSize: '11.5px',
      fontWeight: '600',
      color: '#94a3b8',
      textTransform: 'uppercase',
      letterSpacing: '0.4px',
      marginBottom: '6px',
    },
    darkInput: {
      width: '100%',
      height: '40px',
      padding: '8px 12px',
      background: '#0f172a',
      border: '1px solid #334155',
      borderRadius: '8px',
      color: '#f8fafc',
      fontSize: '13.5px',
      fontFamily: "'Inter', sans-serif",
      boxSizing: 'border-box',
      outline: 'none',
    },
    twoColCards: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '18px',
      alignItems: 'start',
    },
    discountGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '12px',
    },
    paymentGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '12px',
    },
    summaryStrip: {
      marginTop: '12px',
      padding: '10px 12px',
      borderRadius: '8px',
      background: '#0f172a',
      border: '1px solid #334155',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: '13px',
      color: '#cbd5e1',
    },
    billPanel: {
      background: '#ffffff',
      borderRadius: '14px',
      boxShadow: '0 18px 42px rgba(0, 0, 0, 0.35)',
      position: 'sticky',
      top: '80px',
      height: 'fit-content',
      maxHeight: 'calc(100vh - 105px)',
      overflowY: 'auto',
      boxSizing: 'border-box',
      width: '100%',
    },
    billContainer: {
      padding: '16px',
      boxSizing: 'border-box',
    },
    billPaper: {
      background: '#ffffff',
      padding: '14px',
      border: '1px solid #cbd5e1',
      borderRadius: '10px',
      width: '100%',
      maxWidth: '100%',
      margin: '0 auto',
      boxSizing: 'border-box',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      fontSize: '11.5px',
      lineHeight: '1.4',
      color: '#1e293b',
    },
    billHeader: {
      textAlign: 'center',
      marginBottom: '10px',
      paddingBottom: '10px',
      borderBottom: '1px dashed #94a3b8',
    },
    billHeaderH1: {
      fontSize: '15.5px',
      letterSpacing: '0.3px',
      margin: '0 0 4px 0',
      color: '#0f172a',
      fontWeight: '700',
    },
    billHeaderP: {
      fontSize: '10.5px',
      color: '#475569',
      margin: '1.5px 0',
      lineHeight: '1.35',
    },
    billInfo: {
      margin: '8px 0',
      padding: '8px 0',
      borderTop: '1px dashed #cbd5e1',
      borderBottom: '1px dashed #cbd5e1',
    },
    billInfoRow: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '3px',
      fontSize: '11px',
      color: '#334155',
    },
    billNumber: {
      fontWeight: '700',
      color: '#2563eb',
      fontFamily: "'Courier New', monospace",
    },
    customerPreviewCard: {
      margin: '8px 0',
      padding: '8px 10px',
      background: '#f8fafc',
      borderRadius: '6px',
      border: '1px solid #e2e8f0',
      boxSizing: 'border-box',
    },
    customerRow: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: '8px',
      marginBottom: '4px',
      fontSize: '11px',
    },
    customerLabel: {
      fontWeight: '600',
      color: '#475569',
      whiteSpace: 'nowrap',
    },
    customerValue: {
      color: '#0f172a',
      textAlign: 'right',
      wordBreak: 'break-word',
    },
    customerTypeBadge: {
      padding: '2px 7px',
      borderRadius: '4px',
      fontSize: '9.5px',
      fontWeight: '700',
      textTransform: 'uppercase',
    },
    internalBadge: {
      background: '#dbeafe',
      color: '#1e40af',
    },
    externalBadge: {
      background: '#fef3c7',
      color: '#92400e',
    },
    billItems: {
      margin: '10px 0',
    },
    billItemsHeader: {
      display: 'grid',
      gridTemplateColumns: 'minmax(85px, 2fr) 56px 38px 66px',
      gap: '6px',
      fontWeight: '700',
      padding: '6px 8px',
      borderBottom: '1px solid #334155',
      borderTop: '1px solid #e2e8f0',
      fontSize: '10.5px',
      background: '#f1f5f9',
      color: '#0f172a',
      borderRadius: '4px 4px 0 0',
      alignItems: 'center',
    },
    billItem: {
      display: 'grid',
      gridTemplateColumns: 'minmax(85px, 2fr) 56px 38px 66px',
      gap: '6px',
      padding: '6px 8px',
      borderBottom: '1px dotted #cbd5e1',
      fontSize: '11px',
      color: '#1e293b',
      alignItems: 'center',
    },
    billItemEmpty: {
      textAlign: 'center',
      color: '#64748b',
      padding: '12px',
      fontStyle: 'italic',
      fontSize: '11px',
    },
    billItemName: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    },
    billItemSmall: {
      fontSize: '9.5px',
      color: '#64748b',
    },
    billSummary: {
      margin: '10px 0',
      padding: '8px 6px 2px',
      borderTop: '1px solid #334155',
    },
    summaryRow: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '5px',
      fontSize: '11.5px',
      color: '#334155',
    },
    summaryRowTotal: {
      fontWeight: '800',
      fontSize: '14px',
      borderTop: '1px dashed #64748b',
      paddingTop: '7px',
      marginTop: '6px',
      marginBottom: 0,
      color: '#0f172a',
    },
    receiptPaymentBox: {
      margin: '10px 0 0',
      padding: '8px 10px',
      background: '#f8fafc',
      borderRadius: '6px',
      border: '1px solid #e2e8f0',
      fontSize: '11px',
    },
    billFooter: {
      textAlign: 'center',
      marginTop: '12px',
      paddingTop: '8px',
      borderTop: '1px dashed #94a3b8',
      fontSize: '10px',
    },
    billFooterP: {
      margin: '0 0 2px 0',
      color: '#475569',
    },
    actionButtons: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '8px',
      marginTop: '14px',
    },
    whatsappButton: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      height: '40px',
      padding: '0 14px',
      marginTop: '8px',
      background: '#25D366',
      color: 'white',
      border: 'none',
      borderRadius: '8px',
      fontWeight: '600',
      cursor: 'pointer',
      fontSize: '13px',
      transition: 'background 0.2s',
      textDecoration: 'none',
      width: '100%',
      boxSizing: 'border-box',
    },
    btn: {
      height: '38px',
      padding: '0 12px',
      border: 'none',
      borderRadius: '8px',
      fontWeight: '600',
      cursor: 'pointer',
      fontSize: '12.5px',
      transition: 'all 0.2s',
      fontFamily: "'Inter', sans-serif",
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '6px',
      boxSizing: 'border-box',
      whiteSpace: 'nowrap',
    },
    btnDisabled: {
      opacity: 0.5,
      cursor: 'not-allowed',
    },
    btnPrimary: {
      background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
      color: 'white',
    },
    btnSuccess: {
      background: 'linear-gradient(135deg, #16a34a, #15803d)',
      color: 'white',
    },
    btnDanger: {
      background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
      color: 'white',
    },
    btnSecondary: {
      background: '#334155',
      color: 'white',
    },
    btnInfo: {
      background: 'linear-gradient(135deg, #0891b2, #0e7490)',
      color: 'white',
    },
    downloadLink: {
      display: 'none',
    },
    companySelector: {
      position: 'relative',
      minWidth: '240px',
      padding: '9px 14px',
      background: '#0f172a',
      border: '1px solid #334155',
      borderRadius: '8px',
      cursor: 'pointer',
      color: '#f8fafc',
      boxSizing: 'border-box',
    },
    companyName: {
      fontWeight: '600',
      color: '#60a5fa',
      fontSize: '13.5px',
    },
    companyDropdown: {
      position: 'absolute',
      top: 'calc(100% + 6px)',
      right: 0,
      left: 0,
      padding: '6px',
      background: '#1e293b',
      border: '1px solid #475569',
      borderRadius: '8px',
      maxHeight: '220px',
      overflowY: 'auto',
      boxShadow: '0 14px 30px rgba(0,0,0,0.6)',
      zIndex: 1000,
    },
    companyOption: {
      padding: '8px 12px',
      cursor: 'pointer',
      borderBottom: '1px solid #334155',
      color: '#f8fafc',
      fontSize: '13px',
      borderRadius: '6px',
      transition: 'background 0.2s',
    },
  };

  // Check authentication on mount
  useEffect(() => {
    const user = localStorage.getItem('user');
    if (user) {
      try {
        const userData = JSON.parse(user);
        // Set the name for display and the ID for saving
        setCreatedBy(userData.full_name || userData.name || userData.username || 'System');
      } catch (e) {
        setCreatedBy('System');
      }
    } else {
      setIsAuthenticated(false);
      setError('Please login first');
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    }
  }, []);

  // Fetch companies on mount
  useEffect(() => {
    fetchCompanies();
  }, []);

  // Fetch companies from API
  const fetchCompanies = async () => {
    try {
      const response = await api.get('/companies/list');
      if (response.data && response.data.length > 0) {
        setCompanies(response.data);
        // Auto-select first company if available
        const firstCompany = response.data[0];
        setSelectedCompany(firstCompany);
        fetchCompanyDetails(firstCompany.id);
      }
    } catch (err) {
      console.error('Error fetching companies:', err);
      setError('Failed to fetch companies');
    }
  };

  // Fetch company details by ID
  const fetchCompanyDetails = async (companyId) => {
    try {
      const response = await api.get(`/companies/${companyId}`);
      if (response.data) {
        const company = response.data;
        setShopDetails({
          name: company.name || defaultShopDetails.name,
          address: company.address || defaultShopDetails.address,
          city: company.city || defaultShopDetails.city,
          phone: company.phone || '',
          gst: company.gst_number || '',
        });
      }
    } catch (err) {
      console.error('Error fetching company details:', err);
    }
  };

  // Handle company selection
  const handleCompanySelect = async (company) => {
    setSelectedCompany(company);
    setShowCompanySelector(false);
    await fetchCompanyDetails(company.id);
    setSuccess(`Switched to ${company.name}`);
    setTimeout(() => setSuccess(''), 2000);
  };

  // Generate random bill number (for display only, backend will generate unique)
  const generateBillNumber = () => {
    const now = new Date();
    const year = now.getFullYear().toString().slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    const randomChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    setBillNumber(prev => {
      let nextNumber = '';
      do {
        let random = '';
        for (let i = 0; i < 8; i++) {
          random += randomChars.charAt(Math.floor(Math.random() * randomChars.length));
        }
        nextNumber = `BT-${year}${month}${day}-${random}`;
      } while (nextNumber === prev);
      return nextNumber;
    });
  };

  // Update date and time
  const updateDateTime = () => {
    const now = new Date();
    setCurrentDate(formatDate(now));
    setCurrentTime(formatTime(now));
  };

  // Initialize fresh bill form on mount (do not restore stale draft data)
  useEffect(() => {
    localStorage.removeItem('active_draft_bill');
    generateBillNumber();
    updateDateTime();

    const handlePageShow = (event) => {
      if (event.persisted) {
        resetBillFormRef.current();
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    const interval = setInterval(updateDateTime, 60000);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      clearInterval(interval);
    };
  }, []);

  // Search products with debounce (triggers immediately after typing 1 letter)
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (searchQuery.trim().length >= 1) {
        searchProducts();
      } else {
        setSearchResults([]);
      }
    }, 200);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Update payment status when paid amount changes
  useEffect(() => {
    const total = calculateTotal();
    if (paidAmount === 0) {
      setPaymentStatus('pending');
    } else if (paidAmount < total) {
      setPaymentStatus('partial');
    } else if (paidAmount >= total) {
      setPaymentStatus('paid');
    }
  }, [paidAmount, selectedProducts, discount, tax, discountType, taxType]);

  // Set discount based on customer type (only if not manually set)
  useEffect(() => {
    if (!manualDiscount) {
      if (customerType === 'internal') {
        setDiscount(10);
        setDiscountType('percentage');
      } else {
        setDiscount(0);
        setDiscountType('percentage');
      }
    }
  }, [customerType, manualDiscount]);

  // Add thermal print styles
  useEffect(() => {
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        body * {
          visibility: hidden !important;
          margin: 0 !important;
          padding: 0 !important;
          border: none !important;
          box-shadow: none !important;
          background: transparent !important;
        }
        
        #billPaper, #billPaper * {
          visibility: visible !important;
          background: white !important;
          border: none !important;
          box-shadow: none !important;
          outline: none !important;
        }
        
        #billPaper {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 280px !important;
          margin: 0 !important;
          padding: 12px !important;
          border: none !important;
          box-shadow: none !important;
          background: white !important;
        }
        
        #billPaper div,
        #billPaper span,
        #billPaper p,
        #billPaper h1,
        #billPaper h2,
        #billPaper h3,
        #billPaper table,
        #billPaper tr,
        #billPaper td,
        #billPaper th {
          border: none !important;
          box-shadow: none !important;
          outline: none !important;
          background: white !important;
        }
        
        #billPaper .bill-header {
          border-bottom: 1px dashed #000 !important;
        }
        
        #billPaper .bill-info {
          border-top: 1px dashed #000 !important;
          border-bottom: 1px dashed #000 !important;
        }
        
        #billPaper .bill-items-header {
          border-bottom: 1px solid #000 !important;
        }
        
        #billPaper .bill-item {
          border-bottom: 1px dotted #000 !important;
        }
        
        #billPaper .bill-summary {
          border-top: 1px solid #000 !important;
        }
        
        #billPaper .bill-footer {
          border-top: 1px dashed #000 !important;
        }
        
        #billPaper * {
          background: white !important;
          color: black !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        
        #billPaper input,
        #billPaper select,
        #billPaper button,
        #billPaper .no-print {
          display: none !important;
        }
        
        #billPaper .payment-section {
          display: none !important;
        }
        
        #billPaper .customer-section input,
        #billPaper .customer-section select,
        #billPaper .customer-section button {
          display: none !important;
        }
        
        #billPaper .customer-section {
          border: none !important;
          padding: 0 !important;
          margin: 10px 0 !important;
        }
        
        #billPaper .discount-section {
          display: none !important;
        }
        
        @page {
          size: 80mm auto !important;
          margin: 0 !important;
        }
        
        .no-print {
          display: none !important;
        }
      }
      
      @media screen {
        .bill-page-container {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 380px;
        }
        @media (max-width: 1180px) {
          .bill-page-container {
            grid-template-columns: 1fr !important;
          }
          .bill-panel-sticky {
            position: static !important;
            max-height: none !important;
          }
        }
        @media (max-width: 860px) {
          .bill-search-grid,
          .bill-two-col-cards,
          .bill-customer-grid {
            grid-template-columns: 1fr !important;
          }
          .bill-field-span2 {
            grid-column: auto !important;
          }
        }
        @media (max-width: 640px) {
          .bill-selected-header {
            display: none !important;
          }
          .bill-selected-item {
            grid-template-columns: 1fr auto !important;
          }
        }
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Clear payment method specific fields when method changes
  useEffect(() => {
    setShowPaymentDetails(true);
    switch (paymentMethod) {
      case 'cash':
        setCardNumber('');
        setCardHolderName('');
        setUpiId('');
        setTransactionId('');
        setBankName('');
        setChequeNumber('');
        break;
      case 'card':
        setCashReceived(0);
        setUpiId('');
        setTransactionId('');
        setBankName('');
        setChequeNumber('');
        break;
      case 'upi':
        setCashReceived(0);
        setCardNumber('');
        setCardHolderName('');
        setBankName('');
        setChequeNumber('');
        break;
      case 'cheque':
        setCashReceived(0);
        setCardNumber('');
        setCardHolderName('');
        setUpiId('');
        setTransactionId('');
        break;
      default:
        break;
    }
  }, [paymentMethod]);

  // Fetch customer by phone
  const fetchCustomerByPhone = async (phone) => {
    if (phone.length < 10) return;

    setFetchingCustomer(true);
    try {
      const response = await api.get(`/billing/customer/${phone}`);
      if (response.data && response.data.exists) {
        const customer = response.data.customer;
        setCustomerName(customer.name || 'Walk-in Customer');
        setCustomerEmail(customer.email || '');
        setCustomerAddress(customer.address || '');
        setCustomerGST(customer.gst || '');
        setCustomerType(customer.type || 'external');
        setSuccess('Customer found! Details auto-filled.');
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (err) {
      console.error('Error fetching customer:', err);
    } finally {
      setFetchingCustomer(false);
    }
  };

  // Auto-fetch customer when phone reaches 10 digits
  useEffect(() => {
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.length === 10) {
      fetchCustomerByPhone(cleanPhone);
    }
  }, [customerPhone]);




  // Search products API call
  const searchProducts = async () => {
    if (!isAuthenticated) return;

    setSearchLoading(true);
    setError('');

    try {
      const response = await api.get(`/billing/search-products?q=${encodeURIComponent(searchQuery)}`);
      setSearchResults(response.data);
    } catch (err) {
      console.error('Search error:', err);
      if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      } else {
        setError(err.response?.data?.error || 'Failed to search products');
      }
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  // Get product by barcode
  const getProductByBarcode = async () => {
    if (!isAuthenticated) return;
    if (!barcode.trim()) return;

    setLoading(true);
    setError('');

    try {
      const response = await api.get(`/billing/product/barcode/${barcode}`);
      addProductToBill(response.data);
      setBarcode('');
    } catch (err) {
      console.error('Barcode error:', err);
      if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      } else {
        setError(err.response?.data?.error || 'Product not found');
      }
    } finally {
      setLoading(false);
    }
  };

  // Add product to bill
  const addProductToBill = (product) => {
    const existingProduct = selectedProducts.find(p => p.id === product.id);

    if (existingProduct) {
      if (existingProduct.quantity < product.quantity) {
        const updatedProducts = selectedProducts.map(p =>
          p.id === product.id
            ? {
              ...p,
              quantity: p.quantity + 1,
              total: (p.quantity + 1) * p.sellPrice
            }
            : p
        );
        setSelectedProducts(updatedProducts);
        setSuccess(`Added another ${product.name}`);
        setTimeout(() => setSuccess(''), 2000);
      } else {
        setError(`Insufficient stock! Max available: ${product.quantity}`);
        setTimeout(() => setError(''), 3000);
      }
    } else {
      if (product.quantity > 0) {
        setSelectedProducts([
          ...selectedProducts,
          {
            id: product.id,
            name: product.name,
            model: product.model || '',
            sellPrice: product.sellPrice,
            quantity: 1,
            total: product.sellPrice,
            maxQuantity: product.quantity
          }
        ]);
        setSuccess(`${product.name} added to bill`);
        setTimeout(() => setSuccess(''), 2000);
      } else {
        setError('Out of stock!');
        setTimeout(() => setError(''), 3000);
      }
    }

    setSearchQuery('');
    setSearchResults([]);
  };

  // Update quantity - Triggers floating toast notification at bottom-right without shifting page layout
  const updateQuantity = (productId, newQuantity) => {
    const product = selectedProducts.find(p => p.id === productId);

    if (product) {
      newQuantity = parseInt(newQuantity) || 0;

      // Allow quantity to be 0
      if (newQuantity >= 0 && newQuantity <= product.maxQuantity) {
        const updatedProducts = selectedProducts.map(p =>
          p.id === productId
            ? { ...p, quantity: newQuantity, total: newQuantity * p.sellPrice }
            : p
        );
        setSelectedProducts(updatedProducts);

        // Show floating bottom-right toast notification (zero layout shifting!)
        if (newQuantity === 0) {
          setSuccess(`Qty set to 0: ${product.name}`);
        } else {
          setSuccess(`Qty updated: ${newQuantity} × ${product.name}`);
        }
        setTimeout(() => setSuccess(''), 1500);
      } else if (newQuantity > product.maxQuantity) {
        setError(`Max stock reached! (${product.maxQuantity} available)`);
        setTimeout(() => setError(''), 2500);
      }
    }
  };

  // Remove product - Only for complete removal (separate function)
  const removeProduct = (productId) => {
    const product = selectedProducts.find(p => p.id === productId);
    setSelectedProducts(selectedProducts.filter(p => p.id !== productId));
    setSuccess(`${product.name} removed from bill`);
    setTimeout(() => setSuccess(''), 2000);
  };

  // Calculate subtotal (only items with quantity > 0)
  const calculateSubtotal = () => {
    return selectedProducts
      .filter(p => p.quantity > 0)
      .reduce((sum, p) => sum + p.total, 0);
  };

  // Calculate discount amount
  const calculateDiscountAmount = () => {
    const subtotal = calculateSubtotal();
    if (subtotal === 0) return 0;

    if (discountType === 'percentage') {
      return (subtotal * discount) / 100;
    }
    return Math.min(discount, subtotal); // Fixed amount cannot exceed subtotal
  };

  // Calculate tax amount (applied after discount)
  const calculateTaxAmount = () => {
    const subtotal = calculateSubtotal();
    const discountAmount = calculateDiscountAmount();
    const afterDiscount = subtotal - discountAmount;

    if (afterDiscount <= 0) return 0;

    if (taxType === 'percentage') {
      return (afterDiscount * tax) / 100;
    }
    return Math.min(tax, afterDiscount); // Fixed tax cannot exceed after discount amount
  };

  // Calculate total (subtotal - discount + tax)
  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const discountAmount = calculateDiscountAmount();
    const taxAmount = calculateTaxAmount();
    return Math.max(0, subtotal - discountAmount + taxAmount);
  };

  // Calculate change
  const calculateChange = () => {
    const total = calculateTotal();
    return Math.max(0, paidAmount - total);
  };

  // Calculate due amount
  const calculateDue = () => {
    const total = calculateTotal();
    return Math.max(0, total - paidAmount);
  };

  // Handle discount change
  const handleDiscountChange = (value) => {
    setManualDiscount(true); // Mark as manually set
    const numValue = parseFloat(value) || 0;
    const subtotal = calculateSubtotal();

    // Validate based on discount type
    if (discountType === 'percentage') {
      if (numValue > 100) {
        setError('Percentage discount cannot exceed 100%');
        setDiscount(100);
      } else if (numValue < 0) {
        setDiscount(0);
      } else {
        setDiscount(numValue);
      }
    } else {
      if (numValue > subtotal) {
        setError('Fixed discount cannot exceed subtotal');
        setDiscount(subtotal);
      } else if (numValue < 0) {
        setDiscount(0);
      } else {
        setDiscount(numValue);
      }
    }

    // Clear error after 3 seconds
    setTimeout(() => setError(''), 3000);
  };

  // Handle discount type change
  const handleDiscountTypeChange = (type) => {
    setManualDiscount(true); // Mark as manually set
    const subtotal = calculateSubtotal();
    setDiscountType(type);

    // Convert discount value when type changes
    if (type === 'percentage') {
      // If switching to percentage, convert fixed amount to percentage
      if (discountType === 'fixed' && subtotal > 0) {
        const percentage = (discount / subtotal) * 100;
        setDiscount(Math.min(100, Math.round(percentage * 100) / 100));
      } else if (discount > 100) {
        setDiscount(100);
      }
    } else {
      // If switching to fixed, convert percentage to fixed amount
      if (discountType === 'percentage' && subtotal > 0) {
        const fixed = (subtotal * discount) / 100;
        setDiscount(Math.min(subtotal, Math.round(fixed * 100) / 100));
      } else if (discount > subtotal) {
        setDiscount(subtotal);
      }
    }
  };

  // Reset discount to customer default
  const resetDiscountToDefault = () => {
    setManualDiscount(false);
    if (customerType === 'internal') {
      setDiscount(10);
      setDiscountType('percentage');
    } else {
      setDiscount(0);
      setDiscountType('percentage');
    }
  };

  // Handle cash payment
  const handleCashPayment = (received) => {
    const amount = parseFloat(received) || 0;
    setCashReceived(amount);
    setPaidAmount(amount);
  };

  // Handle exact payment
  const handleExactPayment = () => {
    const total = calculateTotal();
    setPaidAmount(total);
    if (paymentMethod === 'cash') {
      setCashReceived(total);
    }
  };

  // Save bill to database
  const saveBillToDatabase = async () => {
    const activeProducts = selectedProducts.filter(p => p.quantity > 0);

    if (activeProducts.length === 0) {
      setError('No items with quantity > 0 to save!');
      return null;
    }

    setLoading(true);
    setError('');

    try {
      // Prepare bill data for API
      const billData = {
        customerName: customerName,
        customerPhone: customerPhone,
        customerEmail: customerEmail,
        customerGST: customerGST,
        customerAddress: customerAddress,
        customerType: customerType === 'internal' ? 'internal' : 'regular',
        vehicleName: vehicleName,
        vehicleNumber: vehicleNumber,
        companyId: selectedCompany?.id,
        discount: discount,
        discountType: discountType === 'percentage' ? 'percentage' : 'amount',
        tax: tax,
        taxType: taxType === 'percentage' ? 'percentage' : 'amount',
        paidAmount: paidAmount,
        paymentMethod: paymentMethod,
        createdBy: JSON.parse(localStorage.getItem('user'))?.id,
        createdByName: createdBy, // Using the state variable which now has the correct name
        items: activeProducts.map(p => ({
          productId: p.id,
          quantity: p.quantity
        }))
      };

      console.log('Saving bill:', billData);

      const response = await api.post('/billing/bills', billData);

      if (response.data.success) {
        localStorage.removeItem('active_draft_bill');

        return {
          billId: response.data.billId,
          billNumber: response.data.billNumber
        };
      } else {
        throw new Error(response.data.error || 'Failed to save bill');
      }
    } catch (err) {
      console.error('Save bill error:', err);
      setError(err.response?.data?.error || err.message || 'Failed to save bill');
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Generate HTML content for bill with updated shop details
  const generateBillHTML = (billNoOverride = billNumber) => {
    const resolvedBillNumber = billNoOverride || billNumber;
    const subtotal = calculateSubtotal();
    const discountAmount = calculateDiscountAmount();
    const taxAmount = calculateTaxAmount();
    const total = calculateTotal();
    const due = calculateDue();
    const change = calculateChange();
    const activeProducts = selectedProducts.filter(p => p.quantity > 0);

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bill - ${resolvedBillNumber}</title>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body {
              margin: 0;
              padding: 20px;
              width: 80mm;
              font-family: 'Courier New', monospace;
              font-size: 11px;
              line-height: 1.3;
              background: white;
            }
            
            #billPaper {
              width: 280px;
              margin: 0 auto;
              padding: 12px;
              background: white;
            }
            
            .bill-header {
              text-align: center;
              margin-bottom: 20px;
            }
            .bill-logo {
              max-width: 120px;
              max-height: 60px;
              margin-bottom: 5px;
              object-fit: contain;
            }
            .bill-header h1 {
              font-size: 16px;
              letter-spacing: 1px;
              margin-bottom: 3px;
              color: #333;
              font-weight: bold;
            }
            
            .bill-header .owner {
              font-size: 10px;
              font-weight: bold;
              color: #333;
              margin: 2px 0;
            }
            
            .bill-header p {
              font-size: 9px;
              color: #666;
              margin: 1px 0;
              line-height: 1.2;
            }
            
            .bill-info {
              margin: 10px 0;
              padding: 6px 0;
              border-top: 1px dashed #000;
              border-bottom: 1px dashed #000;
            }
            
            .bill-info-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 2px;
              font-size: 10px;
            }
            
            .bill-number {
              font-weight: bold;
              color: #007bff;
            }
            
            .customer-section {
              margin: 10px 0;
              padding: 8px;
              background: #f9f9f9;
              border-radius: 2px;
              border: 1px solid #e9ecef;
            }
            
            .customer-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 4px;
              font-size: 10px;
            }
            
            .customer-label {
              font-weight: bold;
              color: #555;
            }
            
            .customer-value {
              color: #333;
              max-width: 180px;
              text-align: right;
            }
            
            .customer-type-badge {
              padding: 2px 6px;
              border-radius: 3px;
              font-size: 9px;
              font-weight: bold;
              text-transform: uppercase;
            }
            
            .internal-badge {
              background: #cce5ff;
              color: #004085;
            }
            
            .external-badge {
              background: #fff3cd;
              color: #856404;
            }
            
            .vehicle-section {
              margin: 8px 0;
              padding: 6px;
              background: #f0f0f0;
              border-radius: 2px;
              border: 1px solid #ddd;
            }
            
            .vehicle-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 4px;
              font-size: 10px;
            }
            
            .bill-items {
              margin: 10px 0;
            }
            
            .bill-items-header {
              display: grid;
              grid-template-columns: 2fr 1fr 1fr 1.5fr;
              font-weight: bold;
              padding: 4px 0;
              border-bottom: 1px solid #000;
              font-size: 10px;
              background: #f0f0f0;
              padding-left: 2px;
            }
            
            .bill-item {
              display: grid;
              grid-template-columns: 2fr 1fr 1fr 1.5fr;
              padding: 3px 0;
              border-bottom: 1px dotted #ccc;
              font-size: 9px;
              padding-left: 2px;
            }
            
            .bill-item-empty {
              text-align: center;
              color: #999;
              padding: 10px;
              font-style: italic;
              font-size: 10px;
            }
            
            .bill-item-name {
              display: flex;
              flex-direction: column;
            }
            
            .bill-item-small {
              font-size: 7px;
              color: #666;
            }
            
            .bill-summary {
              margin: 10px 0;
              padding: 8px 0;
              border-top: 1px solid #000;
            }
            
            .summary-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 3px;
              font-size: 10px;
            }
            
            .summary-row-total {
              font-weight: bold;
              font-size: 12px;
              border-top: 1px dashed #000;
              padding-top: 6px;
              margin-top: 6px;
              color: #333;
            }
            
            .payment-section {
              margin: 10px 0;
              padding: 8px;
              background: #f0f0f0;
              border-radius: 2px;
              border: 1px solid #ddd;
              font-size: 10px;
            }
            
            .payment-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 4px;
              align-items: center;
            }
            
            .bill-footer {
              text-align: center;
              margin-top: 15px;
              padding-top: 10px;
              border-top: 1px dashed #000;
              font-size: 8px;
            }
            
            .bill-footer p {
              margin-bottom: 2px;
              color: #666;
            }
            
            .change-amount {
              font-weight: bold;
              color: ${paidAmount >= total ? '#28a745' : '#dc3545'};
              font-size: 10px;
            }
            
            .created-by {
              margin-top: 8px;
              padding-top: 5px;
              border-top: 1px dotted #ccc;
              font-size: 8px;
              text-align: center;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div id="billPaper">
            <div class="bill-header">
              <img src="/kallingal-logo.jpeg" class="bill-logo" alt="Avva Inventory Logo">
              <h1>${shopDetails.name}</h1>
              <p>${shopDetails.address}</p>
              <p>${shopDetails.city}</p>
              ${shopDetails.phone ? `<p>Ph: ${shopDetails.phone}</p>` : ''}
              ${shopDetails.gst ? `<p>GST: ${shopDetails.gst}</p>` : ''}
            </div>
            
            <div class="bill-info">
              <div class="bill-info-row">
                <span>Bill No:</span>
                <span class="bill-number">${resolvedBillNumber}</span>
              </div>
              <div class="bill-info-row">
                <span>Date:</span>
                <span>${currentDate}</span>
              </div>
              <div class="bill-info-row">
                <span>Time:</span>
                <span>${currentTime}</span>
              </div>
            </div>
            
            <div class="customer-section">
              <div class="customer-row">
                <span class="customer-label">Customer Type:</span>
                <span class="customer-type-badge ${customerType === 'internal' ? 'internal-badge' : 'external-badge'}">
                  ${customerType === 'internal' ? '🏢 INTERNAL' : '👤 EXTERNAL'}
                </span>
              </div>
              
              <div class="customer-row">
                <span class="customer-label">Name:</span>
                <span class="customer-value">${customerName}</span>
              </div>
              
              ${customerPhone ? `
              <div class="customer-row">
                <span class="customer-label">Phone:</span>
                <span class="customer-value">${customerPhone}</span>
              </div>
              ` : ''}
              
              ${customerEmail ? `
              <div class="customer-row">
                <span class="customer-label">Email:</span>
                <span class="customer-value">${customerEmail}</span>
              </div>
              ` : ''}
              
              ${customerAddress ? `
              <div class="customer-row">
                <span class="customer-label">Address:</span>
                <span class="customer-value">${customerAddress}</span>
              </div>
              ` : ''}
              
              ${customerGST ? `
              <div class="customer-row">
                <span class="customer-label">GST:</span>
                <span class="customer-value">${customerGST}</span>
              </div>
              ` : ''}
            </div>
            
            ${(vehicleName || vehicleNumber) ? `
            <div class="vehicle-section">
              <div class="vehicle-row">
                <span class="customer-label">Vehicle:</span>
                <span class="customer-value">${vehicleName || ''}</span>
              </div>
              ${vehicleNumber ? `
              <div class="vehicle-row">
                <span class="customer-label">Vehicle No:</span>
                <span class="customer-value">${vehicleNumber}</span>
              </div>
              ` : ''}
            </div>
            ` : ''}
            
            ${discount > 0 ? `
            <div class="discount-section">
              <div class="discount-amount">
                Discount Amount: -₹${discountAmount.toFixed(2)}
                ${!manualDiscount && customerType === 'internal' ? ' (Staff discount)' : ''}
              </div>
            </div>
            ` : ''}
            
            <div class="bill-items">
              <div class="bill-items-header">
                <span>Item</span>
                <span>Price</span>
                <span>Qty</span>
                <span>Total</span>
              </div>
              <div>
                ${activeProducts.length === 0 ? `
                  <div class="bill-item-empty">
                    <span>--- No items in bill ---</span>
                  </div>
                ` : activeProducts.map(product => `
                  <div class="bill-item">
                    <span class="bill-item-name">
                      ${product.name.length > 12 ? product.name.substring(0, 10) + '...' : product.name}
                      ${product.model ? `<small class="bill-item-small">${product.model}</small>` : ''}
                    </span>
                    <span>₹${product.sellPrice}</span>
                    <span>${product.quantity}</span>
                    <span>₹${product.total.toFixed(2)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
            
            <div class="bill-summary">
              <div class="summary-row">
                <span>Subtotal:</span>
                <span>₹${subtotal.toFixed(2)}</span>
              </div>
              
              ${discount > 0 ? `
              <div class="summary-row">
                <span>Discount (${discount}${discountType === 'percentage' ? '%' : '₹'}):</span>
                <span>-₹${discountAmount.toFixed(2)}</span>
              </div>
              ` : ''}
              
              <div class="summary-row">
                <span>After Discount:</span>
                <span>₹${(subtotal - discountAmount).toFixed(2)}</span>
              </div>
              
              ${tax > 0 ? `
              <div class="summary-row">
                <span>Tax (${tax}${taxType === 'percentage' ? '%' : '₹'}):</span>
                <span>+₹${taxAmount.toFixed(2)}</span>
              </div>
              ` : ''}
              
              <div class="summary-row summary-row-total">
                <span>Total:</span>
                <span>₹${total.toFixed(2)}</span>
              </div>
            </div>
            
            <div class="payment-section">
              <div class="payment-row">
                <span>Payment Method:</span>
                <span>${paymentMethod.toUpperCase()}</span>
              </div>
              
              <div class="payment-row">
                <span>Paid Amount:</span>
                <span>₹${paidAmount.toFixed(2)}</span>
              </div>
              
              <div class="payment-row">
                <span>Payment Status:</span>
                <span style="color: ${paymentStatus === 'paid' ? '#28a745' : paymentStatus === 'partial' ? '#ffc107' : '#dc3545'}; font-weight: bold;">
                  ${paymentStatus.toUpperCase()}
                </span>
              </div>
              
              ${due > 0 && paymentStatus !== 'pending' ? `
              <div class="payment-row">
                <span>Due Amount:</span>
                <span>₹${due.toFixed(2)}</span>
              </div>
              ` : ''}
              
              ${paymentMethod === 'cash' && paidAmount >= total ? `
              <div class="payment-row">
                <span>Change:</span>
                <span class="change-amount">₹${change.toFixed(2)}</span>
              </div>
              ` : ''}
            </div>
            
            <div class="bill-footer">
              <p>Thank you for your purchase!</p>
              <p>Goods once sold not returnable</p>
              <p>** Computer generated bill **</p>
              ${paymentMethod !== 'cash' && transactionId ? `
              <p>${paymentMethod.toUpperCase()}: ${transactionId}</p>
              ` : ''}
              <div class="created-by">
                Bill created by: ${createdBy}
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  };

  // Download bill as HTML file
  const downloadBill = (billNoOverride = billNumber) => {
    const resolvedBillNumber = billNoOverride || billNumber;
    const subtotal = calculateSubtotal();
    if (subtotal === 0) {
      setError('No items with quantity > 0 to download!');
      setTimeout(() => setError(''), 3000);
      return;
    }

    const billHTML = generateBillHTML(resolvedBillNumber);
    const blob = new Blob([billHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Bill_${resolvedBillNumber.replace(/[\/\\]/g, '-')}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Handle payment completion - Save to DB, download, then reset for next bill
  const handlePaymentComplete = async () => {
    const subtotal = calculateSubtotal();
    if (subtotal === 0) {
      setError('No items with quantity > 0 in bill!');
      setTimeout(() => setError(''), 3000);
      return;
    }

    // Save to database first
    const savedData = await saveBillToDatabase();

    if (savedData) {
      downloadBill(savedData.billNumber);
      resetBillForm(`Bill ${savedData.billNumber} saved & downloaded! Ready for new bill.`);
    }
  };

  // Handle print - Save to DB, print, then reset for next bill
  const handlePrint = async () => {
    const subtotal = calculateSubtotal();
    if (subtotal === 0) {
      setError('No items with quantity > 0 to print!');
      setTimeout(() => setError(''), 3000);
      return;
    }

    // Save to database first
    const savedData = await saveBillToDatabase();

    if (savedData) {
      const previousBillNumber = billNumber;
      let billContent = billPaperRef.current ? billPaperRef.current.outerHTML : '';
      if (previousBillNumber && savedData.billNumber) {
        billContent = billContent.split(previousBillNumber).join(savedData.billNumber);
      }

      // Create a new window for printing
      const printWindow = window.open('', '_blank');

      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Bill - ${savedData.billNumber}</title>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <style>
                * {
                  margin: 0;
                  padding: 0;
                  box-sizing: border-box;
                  border: none;
                  background: none;
                  box-shadow: none;
                  outline: none;
                }
                
                body {
                  margin: 0;
                  padding: 0;
                  width: 80mm;
                  font-family: 'Courier New', monospace;
                  font-size: 11px;
                  line-height: 1.3;
                  background: white;
                }
                
                #billPaper {
                  width: 280px;
                  margin: 0 auto;
                  padding: 12px;
                  background: white;
                  border: none;
                }
                
                .bill-header {
                  text-align: center;
                  margin-bottom: 12px;
                  padding-bottom: 8px;
                  border-bottom: 1px dashed #000 !important;
                }
                
                .bill-info {
                  margin: 10px 0;
                  padding: 6px 0;
                  border-top: 1px dashed #000 !important;
                  border-bottom: 1px dashed #000 !important;
                }
                
                .customer-section {
                  margin: 10px 0;
                  padding: 6px;
                  border: 1px solid #ddd !important;
                }
                
                .customer-row {
                  display: flex;
                  justify-content: space-between;
                  margin-bottom: 3px;
                  font-size: 10px;
                }
                
                .customer-type-badge {
                  padding: 2px 6px;
                  border-radius: 3px;
                  font-size: 9px;
                  font-weight: bold;
                }
                
                .internal-badge {
                  background: #cce5ff !important;
                  color: #004085 !important;
                }
                
                .external-badge {
                  background: #fff3cd !important;
                  color: #856404 !important;
                }
                
                .vehicle-section {
                  margin: 8px 0;
                  padding: 6px;
                  border: 1px solid #ddd !important;
                }
                
                .vehicle-row {
                  display: flex;
                  justify-content: space-between;
                  margin-bottom: 4px;
                  font-size: 10px;
                }
                
                .bill-items-header {
                  display: grid;
                  grid-template-columns: 2fr 1fr 1fr 1.5fr;
                  font-weight: bold;
                  padding: 4px 0;
                  border-bottom: 1px solid #000 !important;
                  font-size: 10px;
                }
                
                .bill-item {
                  display: grid;
                  grid-template-columns: 2fr 1fr 1fr 1.5fr;
                  padding: 3px 0;
                  border-bottom: 1px dotted #000 !important;
                  font-size: 9px;
                }
                
                .bill-summary {
                  margin: 10px 0;
                  padding: 8px 0;
                  border-top: 1px solid #000 !important;
                }
                
                .summary-row {
                  display: flex;
                  justify-content: space-between;
                  margin-bottom: 3px;
                  font-size: 10px;
                }
                
                .summary-row-total {
                  font-weight: bold;
                  font-size: 12px;
                  border-top: 1px dashed #000 !important;
                  padding-top: 6px;
                  margin-top: 6px;
                }
                
                .bill-footer {
                  text-align: center;
                  margin-top: 15px;
                  padding-top: 10px;
                  border-top: 1px dashed #000 !important;
                  font-size: 8px;
                }
                
                .created-by {
                  margin-top: 8px;
                  padding-top: 5px;
                  border-top: 1px dotted #000 !important;
                  font-size: 8px;
                  text-align: center;
                }
                
                input, select, button, textarea, .no-print {
                  display: none !important;
                }
                
                .payment-section {
                  display: none !important;
                }
                
                .discount-section {
                  display: none !important;
                }
                
                * {
                  background: white !important;
                  color: black !important;
                  -webkit-print-color-adjust: exact;
                  print-color-adjust: exact;
                }
                
                @page {
                  size: 80mm auto;
                  margin: 0;
                }
              </style>
            </head>
            <body>
              ${billContent}
              <script>
                window.onload = function() {
                  // Small delay to ensure styles are applied
                  setTimeout(function() {
                    window.print();
                    // Close after print dialog is handled
                    setTimeout(function() {
                      window.close();
                    }, 500);
                  }, 300);
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
        resetBillForm(`Bill ${savedData.billNumber} saved and sent to print! Ready for new bill.`);
      } else {
        resetBillForm();
        setError(`Bill ${savedData.billNumber} saved, but print pop-up was blocked. Please allow pop-ups.`);
        setTimeout(() => setError(''), 4000);
      }
    }
  };

  // Handle WhatsApp share
  const handleWhatsAppShare = () => {
    if (!customerPhone) {
      setError('Please enter customer phone number to share via WhatsApp');
      setTimeout(() => setError(''), 3000);
      return;
    }

    // Clean phone number (remove non-digits)
    const cleanPhone = customerPhone.replace(/\D/g, '');

    // Check if phone number is valid
    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit phone number');
      setTimeout(() => setError(''), 3000);
      return;
    }

    // Format phone number for WhatsApp (add country code if not present)
    const whatsappNumber = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    // Create message
    const subtotal = calculateSubtotal();
    const discountAmount = calculateDiscountAmount();
    const taxAmount = calculateTaxAmount();
    const total = calculateTotal();
    const due = calculateDue();
    const activeProducts = selectedProducts.filter(p => p.quantity > 0);

    let message = `*Kallingal Timbers & Furniture*\n`;
    message += `${shopDetails.address}\n`;
    message += `${shopDetails.city}\n`;
    if (shopDetails.phone) message += `Ph: ${shopDetails.phone}\n`;
    message += `Bill No: ${billNumber}\n`;
    message += `Date: ${currentDate} ${currentTime}\n`;
    message += `Customer: ${customerName}\n`;
    message += `Type: ${customerType === 'internal' ? 'INTERNAL' : 'EXTERNAL'}\n`;
    if (vehicleName) message += `Vehicle: ${vehicleName}\n`;
    if (vehicleNumber) message += `Vehicle No: ${vehicleNumber}\n`;
    message += `================\n`;
    message += `ITEMS:\n`;

    activeProducts.forEach(p => {
      message += `${p.name.substring(0, 15)}... ${p.quantity}x ₹${p.sellPrice} = ₹${p.total.toFixed(2)}\n`;
    });

    message += `================\n`;
    message += `Subtotal: ₹${subtotal.toFixed(2)}\n`;
    if (discountAmount > 0) message += `Discount: -₹${discountAmount.toFixed(2)}\n`;
    if (taxAmount > 0) message += `Tax: +₹${taxAmount.toFixed(2)}\n`;
    message += `*TOTAL: ₹${total.toFixed(2)}*\n`;
    message += `================\n`;
    message += `Payment: ${paymentMethod.toUpperCase()}\n`;
    message += `Paid: ₹${paidAmount.toFixed(2)}\n`;
    message += `Status: ${paymentStatus.toUpperCase()}\n`;
    if (due > 0) message += `Due: ₹${due.toFixed(2)}\n`;
    message += `================\n`;
    message += `Thank you for shopping with us!\n`;
    message += `Goods once sold not returnable\n`;
    message += `Created by: ${createdBy}`;

    // Encode message for URL
    const encodedMessage = encodeURIComponent(message);

    // Open WhatsApp with customer's number
    window.open(`https://wa.me/${whatsappNumber}?text=${encodedMessage}`, '_blank');

    setSuccess('WhatsApp opened with bill details!');
    setTimeout(() => setSuccess(''), 3000);
  };

  // Reset entire bill form to a fresh, blank state
  const resetBillForm = (successMessage = '') => {
    localStorage.removeItem('active_draft_bill');
    setSearchQuery('');
    setSearchResults([]);
    setSelectedProducts([]);
    setBarcode('');
    setCustomerName('Walk-in Customer');
    setCustomerPhone('');
    setCustomerEmail('');
    setCustomerGST('');
    setCustomerAddress('');
    setCustomerType('external');
    setVehicleName('');
    setVehicleNumber('');
    setDiscount(0);
    setDiscountType('percentage');
    setManualDiscount(false);
    setShowDiscountInput(false);
    setTax(0);
    setTaxType('percentage');
    setPaidAmount(0);
    setCashReceived(0);
    setPaymentMethod('cash');
    setPaymentStatus('pending');
    setCardNumber('');
    setCardHolderName('');
    setUpiId('');
    setTransactionId('');
    setBankName('');
    setChequeNumber('');
    setFetchingCustomer(false);
    setError('');
    setBillSaved(false);
    setShowWhatsApp(false);
    setLastGeneratedBill(null);
    setSavedBillId(null);
    updateDateTime();
    generateBillNumber();

    if (successMessage) {
      setSuccess(successMessage);
      setTimeout(() => setSuccess(''), 3500);
    }
  };

  resetBillFormRef.current = resetBillForm;

  // Clear/delete draft bill
  const clearBill = (confirmUser = true) => {
    if (!confirmUser || window.confirm('Are you sure you want to delete this draft bill? All added items and quantities will be removed.')) {
      resetBillForm(confirmUser ? 'Bill form cleared' : '');
    }
  };

  // Handle new bill
  const handleNewBill = () => {
    clearBill(true);
  };

  // Handle key press for barcode
  const handleBarcodeKeyPress = (e) => {
    if (e.key === 'Enter') {
      getProductByBarcode();
    }
  };

  // Test API connection
  const testAPIConnection = async () => {
    try {
      const response = await api.get('/health');
      console.log('API Health:', response.data);
    } catch (err) {
      console.error('API Health Check Failed:', err);
    }
  };

  // Run API test on mount
  useEffect(() => {
    testAPIConnection();
  }, []);

  // Filter out items with quantity 0 for display in bill summary
  const activeProducts = selectedProducts.filter(p => p.quantity > 0);
  const subtotal = calculateSubtotal();
  const discountAmount = calculateDiscountAmount();
  const taxAmount = calculateTaxAmount();
  const total = calculateTotal();
  const due = calculateDue();
  const change = calculateChange();

  // Dynamic styles that depend on state
  const dynamicStyles = {
    changeAmount: {
      fontWeight: 'bold',
      color: paidAmount >= total ? '#34d399' : '#f87171',
      fontSize: '11px',
    },
    zeroQuantity: {
      opacity: 0.6,
      background: 'rgba(245, 158, 11, 0.15)',
      border: '1px solid rgba(245, 158, 11, 0.4)',
    }
  };

  // Show login required message if not authenticated
  if (!isAuthenticated) {
    return (
      <div style={{ ...baseStyles.container, justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ background: 'white', padding: '40px', borderRadius: '10px', textAlign: 'center' }}>
          <h2>🔒 Authentication Required</h2>
          <p style={{ color: '#dc3545', margin: '20px 0' }}>{error || 'Please login to access billing'}</p>
          <button
            style={{ ...baseStyles.btn, ...baseStyles.btnPrimary, padding: '10px 30px' }}
            onClick={() => window.location.href = '/login'}
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  // Handle phone number input change
  const handlePhoneChange = (e) => {
    const value = e.target.value.replace(/\D/g, ''); // Only allow digits
    if (value.length <= 10) {
      setCustomerPhone(value);
    }
  };

  return (
    <>
      {/* Floating Toast Notification Container (Prevents page layout shifting) */}
      <div style={baseStyles.toastContainer} className="no-print">
        {error && (
          <div style={{ ...baseStyles.alert, ...baseStyles.alertError }}>
            ⚠️ {error}
          </div>
        )}
        {success && (
          <div style={{ ...baseStyles.alert, ...baseStyles.alertSuccess }}>
            ✅ {success}
          </div>
        )}
      </div>

      <div style={baseStyles.container} className="bill-page-container">
        {/* Left Workspace - Structured Cards */}
        <div style={baseStyles.leftWorkspace} className="no-print bill-product-panel">
          {/* Header & Company Selector Card */}
          <div style={baseStyles.card}>
            <div style={baseStyles.headerRow}>
              <div>
                <h2 style={baseStyles.productPanelTitle}>🧾 Create New Bill</h2>
                <div style={baseStyles.headerMetaRow}>
                  <span style={baseStyles.metaBadge}>
                    Bill No: <strong style={{ color: '#60a5fa', fontFamily: "'Courier New', monospace" }}>{billNumber}</strong>
                  </span>
                  <span style={baseStyles.metaBadge}>📅 {currentDate}</span>
                  <span style={baseStyles.metaBadge}>🕒 {currentTime}</span>
                  <span style={baseStyles.metaBadge}>👤 {createdBy}</span>
                </div>
              </div>

              {companies.length > 0 && (
                <div style={baseStyles.companySelector}>
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
                    onClick={() => setShowCompanySelector(!showCompanySelector)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      🏢 <span style={baseStyles.companyName}>
                        {selectedCompany ? selectedCompany.name : 'Select Company'}
                      </span>
                    </span>
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>{showCompanySelector ? '▲' : '▼'}</span>
                  </div>
                  {showCompanySelector && (
                    <div style={baseStyles.companyDropdown}>
                      {companies.map(company => (
                        <div
                          key={company.id}
                          style={baseStyles.companyOption}
                          onClick={() => handleCompanySelect(company)}
                          onMouseEnter={(e) => e.currentTarget.style.background = '#334155'}
                          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                        >
                          {company.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Search & Barcode Card */}
          <div style={baseStyles.card}>
            <div style={baseStyles.cardTitle}>
              <span>🔍 Add Products</span>
              <span style={{ fontSize: '12px', fontWeight: '500', color: '#94a3b8' }}>
                Search by name or scan barcode
              </span>
            </div>

            <div style={baseStyles.searchGrid} className="bill-search-grid">
              <div style={baseStyles.searchBox}>
                <label style={baseStyles.searchLabel}>Search Products</label>
                <div style={baseStyles.searchInputWrap}>
                  <input
                    type="text"
                    style={baseStyles.searchInput}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type product name or model..."
                    autoComplete="off"
                    onFocus={(e) => {
                      e.target.style.borderColor = '#60a5fa';
                      if (searchQuery.trim().length >= 1) searchProducts();
                    }}
                    onBlur={(e) => e.target.style.borderColor = '#334155'}
                  />
                  {searchLoading && <div style={baseStyles.searchLoading}>Searching...</div>}

                  {searchQuery.trim().length >= 1 && (
                    <div style={baseStyles.searchResults}>
                      {searchLoading ? (
                        <div style={{ padding: '14px', textAlign: 'center', color: '#60a5fa', fontSize: '13px' }}>
                          Searching products...
                        </div>
                      ) : searchResults.length > 0 ? (
                        searchResults.map(product => (
                          <div
                            key={product.id}
                            style={baseStyles.searchResultItem}
                            onClick={() => addProductToBill(product)}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#334155'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                          >
                            <div style={baseStyles.resultInfo}>
                              <div style={baseStyles.resultName}>{product.name}</div>
                              <div style={baseStyles.resultDetails}>
                                {product.model ? `${product.model} | ` : ''}Stock: <span style={{ color: product.quantity > 0 ? '#34d399' : '#f87171', fontWeight: 'bold' }}>{product.quantity}</span>
                              </div>
                            </div>
                            <div style={baseStyles.resultPrice}>₹{product.sellPrice}</div>
                          </div>
                        ))
                      ) : (
                        <div style={{ padding: '14px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                          No products found matching "{searchQuery}"
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div style={baseStyles.barcodeGroup}>
                <label style={baseStyles.searchLabel}>Barcode Scan</label>
                <div style={baseStyles.barcodeInput}>
                  <input
                    type="text"
                    style={baseStyles.barcodeField}
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    onKeyPress={handleBarcodeKeyPress}
                    placeholder="Scan or enter barcode..."
                    onFocus={(e) => e.target.style.borderColor = '#34d399'}
                    onBlur={(e) => e.target.style.borderColor = '#334155'}
                  />
                  <button
                    type="button"
                    style={{
                      ...baseStyles.barcodeButton,
                      ...(loading ? baseStyles.barcodeButtonDisabled : {})
                    }}
                    onClick={getProductByBarcode}
                    disabled={loading}
                  >
                    {loading ? 'Adding...' : 'Add'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Current Bill Items Card */}
          <div style={baseStyles.card}>
            <div style={baseStyles.cardTitle}>
              <span>🛒 Current Bill Items</span>
              <span style={{ fontSize: '12px', fontWeight: '600', color: '#60a5fa' }}>
                {activeProducts.length} active / {selectedProducts.length} total
              </span>
            </div>

            {selectedProducts.length > 0 && (
              <div style={baseStyles.selectedItemsHeader} className="bill-selected-header">
                <span>Product</span>
                <span style={{ textAlign: 'right' }}>Price</span>
                <span style={{ textAlign: 'center' }}>Qty</span>
                <span style={{ textAlign: 'right' }}>Total</span>
                <span style={{ textAlign: 'center' }}>Action</span>
              </div>
            )}

            <div style={baseStyles.selectedItemsList}>
              {selectedProducts.length === 0 ? (
                <p style={baseStyles.noItems}>No items added yet. Search or scan products to add.</p>
              ) : (
                selectedProducts.map(product => (
                  <div
                    key={product.id}
                    style={{
                      ...baseStyles.selectedItem,
                      ...(product.quantity === 0 ? dynamicStyles.zeroQuantity : {})
                    }}
                    className="bill-selected-item"
                  >
                    <div style={baseStyles.itemInfo}>
                      <span style={baseStyles.itemName}>{product.name}</span>
                      <span style={baseStyles.itemModel}>
                        {product.model ? `${product.model} • ` : ''}Stock: {product.maxQuantity}
                      </span>
                    </div>
                    <div style={baseStyles.itemPrice}>₹{product.sellPrice}</div>

                    <div style={baseStyles.qtyStepper}>
                      <button
                        type="button"
                        style={baseStyles.qtyBtnMinus}
                        onClick={() => {
                          if (product.quantity <= 1) {
                            removeProduct(product.id);
                          } else {
                            updateQuantity(product.id, product.quantity - 1);
                          }
                        }}
                        title={product.quantity <= 1 ? "Remove item" : "Decrease quantity"}
                      >
                        −
                      </button>
                      <span style={baseStyles.qtyValue}>{product.quantity}</span>
                      <button
                        type="button"
                        style={{
                          ...baseStyles.qtyBtnPlus,
                          opacity: product.quantity >= product.maxQuantity ? 0.4 : 1,
                          cursor: product.quantity >= product.maxQuantity ? 'not-allowed' : 'pointer'
                        }}
                        onClick={() => updateQuantity(product.id, Math.min(product.maxQuantity, product.quantity + 1))}
                        disabled={product.quantity >= product.maxQuantity}
                        title="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <div style={baseStyles.itemTotal}>₹{product.total.toFixed(2)}</div>
                    <button
                      type="button"
                      style={baseStyles.removeBtn}
                      onClick={() => removeProduct(product.id)}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.32)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.16)'}
                      title="Remove item"
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>

            {selectedProducts.length > 0 && (
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '12px', textAlign: 'right', marginBottom: 0 }}>
                💡 Click − on Qty 1 or × to remove an item from the bill
              </p>
            )}
          </div>

          {/* Customer Details Card */}
          <div style={baseStyles.card}>
            <div style={baseStyles.cardTitle}>
              <span>👤 Customer Details</span>
              <span style={{ fontSize: '12px', fontWeight: '600', color: customerType === 'internal' ? '#34d399' : '#94a3b8' }}>
                {customerType === 'internal' ? '🏢 Internal Staff (10% default discount)' : '👤 External Customer'}
              </span>
            </div>

            <div style={baseStyles.darkFormGrid} className="bill-customer-grid">
              <div style={baseStyles.darkFieldGroup}>
                <label style={baseStyles.darkLabel}>Customer Type</label>
                <select
                  style={baseStyles.darkInput}
                  value={customerType}
                  onChange={(e) => {
                    setCustomerType(e.target.value);
                    setManualDiscount(false);
                  }}
                >
                  <option value="external">👤 External</option>
                  <option value="internal">🏢 Internal (Staff)</option>
                </select>
              </div>

              <div style={baseStyles.darkFieldGroup}>
                <label style={baseStyles.darkLabel}>Phone Number</label>
                <input
                  type="text"
                  style={{
                    ...baseStyles.darkInput,
                    borderColor: fetchingCustomer ? '#60a5fa' : '#334155',
                  }}
                  value={customerPhone}
                  onChange={handlePhoneChange}
                  placeholder={fetchingCustomer ? "Searching..." : "10-digit phone"}
                  maxLength="10"
                />
              </div>

              <div style={baseStyles.darkFieldGroup}>
                <label style={baseStyles.darkLabel}>Customer Name</label>
                <input
                  type="text"
                  style={baseStyles.darkInput}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name"
                />
              </div>

              <div style={baseStyles.darkFieldGroup}>
                <label style={baseStyles.darkLabel}>Email Address</label>
                <input
                  type="email"
                  style={baseStyles.darkInput}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email Address"
                />
              </div>

              <div style={baseStyles.darkFieldGroup}>
                <label style={baseStyles.darkLabel}>Address</label>
                <input
                  type="text"
                  style={baseStyles.darkInput}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Address"
                />
              </div>

              <div style={baseStyles.darkFieldGroup}>
                <label style={baseStyles.darkLabel}>GST Number</label>
                <input
                  type="text"
                  style={baseStyles.darkInput}
                  value={customerGST}
                  onChange={(e) => setCustomerGST(e.target.value)}
                  placeholder="GST Number (if applicable)"
                />
              </div>
            </div>
          </div>

          {/* Discount & Payment Cards Side-by-Side */}
          <div style={baseStyles.twoColCards} className="bill-two-col-cards">
            {/* Discount Card */}
            <div style={baseStyles.card}>
              <div
                style={{ ...baseStyles.cardTitle, cursor: 'pointer', userSelect: 'none' }}
                onClick={() => setShowDiscountInput(!showDiscountInput)}
              >
                <span>{manualDiscount ? '✏️ Manual Discount' : '💰 Default Discount'}</span>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#60a5fa' }}>
                  {showDiscountInput ? 'Hide ▲' : 'Edit ▼'}
                </span>
              </div>

              {showDiscountInput && (
                <div style={baseStyles.discountGrid}>
                  <div style={baseStyles.darkFieldGroup}>
                    <label style={baseStyles.darkLabel}>Type</label>
                    <select
                      style={baseStyles.darkInput}
                      value={discountType}
                      onChange={(e) => handleDiscountTypeChange(e.target.value)}
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>

                  <div style={baseStyles.darkFieldGroup}>
                    <label style={baseStyles.darkLabel}>
                      {discountType === 'percentage' ? 'Discount (%)' : 'Amount (₹)'}
                    </label>
                    <input
                      type="number"
                      style={baseStyles.darkInput}
                      value={discount}
                      onChange={(e) => handleDiscountChange(e.target.value)}
                      min="0"
                      max={discountType === 'percentage' ? 100 : subtotal}
                      step={discountType === 'percentage' ? '1' : '0.01'}
                      placeholder={discountType === 'percentage' ? 'Enter %' : 'Enter amount'}
                    />
                  </div>
                </div>
              )}

              <div style={{ ...baseStyles.summaryStrip, marginTop: showDiscountInput ? '12px' : 0 }}>
                <span>
                  Discount Amount
                  {!manualDiscount && customerType === 'internal' && (
                    <span style={{ fontSize: '11px', marginLeft: '6px', color: '#34d399' }}>
                      (Staff discount)
                    </span>
                  )}
                </span>
                <strong style={{ color: '#fbbf24' }}>-₹{discountAmount.toFixed(2)}</strong>
              </div>

              {manualDiscount && (
                <button
                  type="button"
                  style={{
                    ...baseStyles.btn,
                    ...baseStyles.btnSecondary,
                    width: '100%',
                    marginTop: '10px'
                  }}
                  onClick={resetDiscountToDefault}
                >
                  Reset to Default
                </button>
              )}
            </div>

            {/* Payment Details Card */}
            <div style={baseStyles.card}>
              <div style={baseStyles.cardTitle}>
                <span>💳 Payment Details</span>
                <span style={{
                  fontSize: '12px',
                  fontWeight: '700',
                  color: paymentStatus === 'paid' ? '#34d399' :
                    paymentStatus === 'partial' ? '#fbbf24' : '#f87171'
                }}>
                  {paymentStatus.toUpperCase()}
                </span>
              </div>

              <div style={baseStyles.paymentGrid}>
                <div style={baseStyles.darkFieldGroup}>
                  <label style={baseStyles.darkLabel}>Payment Method</label>
                  <select
                    style={baseStyles.darkInput}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="cash">💵 Cash</option>
                    <option value="card">💳 Card</option>
                    <option value="upi">📱 UPI</option>
                    <option value="cheque">📝 Cheque</option>
                    <option value="mixed">🔄 Mixed</option>
                  </select>
                </div>

                <div style={baseStyles.darkFieldGroup}>
                  <label style={baseStyles.darkLabel}>Paid Amount (₹)</label>
                  <input
                    type="number"
                    style={baseStyles.darkInput}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                    min="0"
                    step="0.01"
                  />
                </div>

                {showPaymentDetails && paymentMethod === 'cash' && (
                  <>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Cash Received (₹)</label>
                      <input
                        type="number"
                        style={baseStyles.darkInput}
                        value={cashReceived}
                        onChange={(e) => handleCashPayment(e.target.value)}
                        min="0"
                        step="0.01"
                      />
                    </div>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Quick Fill</label>
                      <button
                        type="button"
                        style={{
                          ...baseStyles.btn,
                          ...baseStyles.btnSecondary,
                          width: '100%',
                          height: '40px'
                        }}
                        onClick={handleExactPayment}
                      >
                        Exact Amount
                      </button>
                    </div>
                  </>
                )}

                {showPaymentDetails && paymentMethod === 'card' && (
                  <>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Card Number (Last 4)</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="Last 4 digits"
                        maxLength="4"
                      />
                    </div>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Card Holder Name</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={cardHolderName}
                        onChange={(e) => setCardHolderName(e.target.value)}
                        placeholder="Card Holder Name"
                      />
                    </div>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Transaction ID</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="Transaction ID"
                      />
                    </div>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Quick Fill</label>
                      <button
                        type="button"
                        style={{
                          ...baseStyles.btn,
                          ...baseStyles.btnSecondary,
                          width: '100%',
                          height: '40px'
                        }}
                        onClick={handleExactPayment}
                      >
                        Exact Amount
                      </button>
                    </div>
                  </>
                )}

                {showPaymentDetails && paymentMethod === 'upi' && (
                  <>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>UPI ID</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="UPI ID"
                      />
                    </div>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Transaction ID</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="Transaction ID"
                      />
                    </div>
                    <div style={{ ...baseStyles.darkFieldGroup, gridColumn: '1 / -1' }}>
                      <button
                        type="button"
                        style={{
                          ...baseStyles.btn,
                          ...baseStyles.btnSecondary,
                          width: '100%',
                          height: '40px'
                        }}
                        onClick={handleExactPayment}
                      >
                        Exact Amount
                      </button>
                    </div>
                  </>
                )}

                {showPaymentDetails && paymentMethod === 'cheque' && (
                  <>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Cheque Number</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={chequeNumber}
                        onChange={(e) => setChequeNumber(e.target.value)}
                        placeholder="Cheque Number"
                      />
                    </div>
                    <div style={baseStyles.darkFieldGroup}>
                      <label style={baseStyles.darkLabel}>Bank Name</label>
                      <input
                        type="text"
                        style={baseStyles.darkInput}
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="Bank Name"
                      />
                    </div>
                    <div style={{ ...baseStyles.darkFieldGroup, gridColumn: '1 / -1' }}>
                      <button
                        type="button"
                        style={{
                          ...baseStyles.btn,
                          ...baseStyles.btnSecondary,
                          width: '100%',
                          height: '40px'
                        }}
                        onClick={handleExactPayment}
                      >
                        Exact Amount
                      </button>
                    </div>
                  </>
                )}

                {showPaymentDetails && paymentMethod === 'mixed' && (
                  <div style={{ ...baseStyles.darkFieldGroup, gridColumn: '1 / -1', gap: '10px' }}>
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                      Mixed payment - Please enter details in POS
                    </div>
                    <button
                      type="button"
                      style={{
                        ...baseStyles.btn,
                        ...baseStyles.btnSecondary,
                        width: '100%',
                        height: '40px'
                      }}
                      onClick={handleExactPayment}
                    >
                      Exact Amount
                    </button>
                  </div>
                )}
              </div>

              <div style={{ ...baseStyles.summaryStrip, flexWrap: 'wrap', gap: '10px' }}>
                {paymentMethod === 'cash' && (
                  <span>
                    Change:{' '}
                    <span style={{ ...dynamicStyles.changeAmount, fontSize: '13px' }}>
                      ₹{change.toFixed(2)}
                    </span>
                  </span>
                )}
                {due > 0 && paymentStatus !== 'pending' && (
                  <span>
                    Due: <strong style={{ color: '#f87171' }}>₹{due.toFixed(2)}</strong>
                  </span>
                )}
                <span style={{ marginLeft: 'auto' }}>
                  Net Total: <strong style={{ color: '#f8fafc', fontSize: '14px' }}>₹{total.toFixed(2)}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel - Clean Live Thermal Receipt Preview */}
        <div style={baseStyles.billPanel} className="no-print bill-panel-sticky">
          <div style={baseStyles.billContainer}>
            <div
              style={baseStyles.billPaper}
              id="billPaper"
              ref={billPaperRef}
            >
              <div className="bill-header" style={baseStyles.billHeader}>
                <img
                  src="/kallingal-logo.jpeg"
                  alt="Avva Inventory Logo"
                  style={{ maxWidth: '82px', marginBottom: '6px', display: 'block', marginLeft: 'auto', marginRight: 'auto' }}
                />
                <h1 style={baseStyles.billHeaderH1}>{shopDetails.name}</h1>
                <p style={baseStyles.billHeaderP}>{shopDetails.address}</p>
                <p style={baseStyles.billHeaderP}>{shopDetails.city}</p>
                {shopDetails.phone && <p style={baseStyles.billHeaderP}>Ph: {shopDetails.phone}</p>}
                {shopDetails.gst && <p style={baseStyles.billHeaderP}>GST: {shopDetails.gst}</p>}
              </div>

              <div className="bill-info" style={baseStyles.billInfo}>
                <div style={baseStyles.billInfoRow}>
                  <span>Bill No:</span>
                  <span style={baseStyles.billNumber}>{billNumber}</span>
                </div>
                <div style={baseStyles.billInfoRow}>
                  <span>Date:</span>
                  <span>{currentDate}</span>
                </div>
                <div style={{ ...baseStyles.billInfoRow, marginBottom: 0 }}>
                  <span>Time:</span>
                  <span>{currentTime}</span>
                </div>
              </div>

              <div className="customer-section" style={baseStyles.customerPreviewCard}>
                <div style={baseStyles.customerRow}>
                  <span style={baseStyles.customerLabel}>Customer Type:</span>
                  <span
                    style={{
                      ...baseStyles.customerTypeBadge,
                      ...(customerType === 'internal' ? baseStyles.internalBadge : baseStyles.externalBadge)
                    }}
                  >
                    {customerType === 'internal' ? '🏢 INTERNAL' : '👤 EXTERNAL'}
                  </span>
                </div>

                <div style={baseStyles.customerRow}>
                  <span style={baseStyles.customerLabel}>Name:</span>
                  <span style={baseStyles.customerValue}>{customerName}</span>
                </div>

                {customerPhone && (
                  <div style={baseStyles.customerRow}>
                    <span style={{ ...baseStyles.customerLabel, color: '#2563eb' }}>Phone Number:</span>
                    <span style={baseStyles.customerValue}>{customerPhone}</span>
                  </div>
                )}

                {customerEmail && (
                  <div style={baseStyles.customerRow}>
                    <span style={baseStyles.customerLabel}>Email:</span>
                    <span style={baseStyles.customerValue}>{customerEmail}</span>
                  </div>
                )}

                {customerAddress && (
                  <div style={baseStyles.customerRow}>
                    <span style={baseStyles.customerLabel}>Address:</span>
                    <span style={baseStyles.customerValue}>{customerAddress}</span>
                  </div>
                )}

                {customerGST && (
                  <div style={{ ...baseStyles.customerRow, marginBottom: 0 }}>
                    <span style={baseStyles.customerLabel}>GST:</span>
                    <span style={baseStyles.customerValue}>{customerGST}</span>
                  </div>
                )}
              </div>

              {/* Display vehicle info in print version */}
              {(vehicleName || vehicleNumber) && (
                <div style={{ margin: '8px 0', padding: '8px 10px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '11px' }} className="no-print-visible">
                  <div><strong>Vehicle:</strong> {vehicleName || '-'}</div>
                  {vehicleNumber && <div><strong>Reg No:</strong> {vehicleNumber}</div>}
                </div>
              )}

              <div className="bill-items" style={baseStyles.billItems}>
                <div className="bill-items-header" style={baseStyles.billItemsHeader}>
                  <span>Item</span>
                  <span style={{ textAlign: 'right' }}>Price</span>
                  <span style={{ textAlign: 'center' }}>Qty</span>
                  <span style={{ textAlign: 'right' }}>Total</span>
                </div>
                <div>
                  {activeProducts.length === 0 ? (
                    <div style={baseStyles.billItemEmpty}>
                      <span>--- No items in bill ---</span>
                    </div>
                  ) : (
                    activeProducts.map(product => (
                      <div key={product.id} className="bill-item" style={baseStyles.billItem}>
                        <span style={baseStyles.billItemName}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {product.name}
                          </span>
                          {product.model && (
                            <small style={baseStyles.billItemSmall}>{product.model}</small>
                          )}
                        </span>
                        <span style={{ textAlign: 'right' }}>₹{product.sellPrice}</span>
                        <span style={{ textAlign: 'center' }}>{product.quantity}</span>
                        <span style={{ textAlign: 'right', fontWeight: '600' }}>₹{product.total.toFixed(2)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bill-summary" style={baseStyles.billSummary}>
                <div className="summary-row" style={baseStyles.summaryRow}>
                  <span>Subtotal:</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>

                <div className="summary-row" style={baseStyles.summaryRow}>
                  <span>
                    Discount
                    {discount > 0 && (
                      <span style={{ fontSize: '10px', color: '#64748b' }}>
                        {' '}({discount}{discountType === 'percentage' ? '%' : '₹'})
                      </span>
                    )}:
                  </span>
                  <span>-₹{discountAmount.toFixed(2)}</span>
                </div>

                <div className="summary-row" style={baseStyles.summaryRow}>
                  <span>After Discount:</span>
                  <span>₹{(subtotal - discountAmount).toFixed(2)}</span>
                </div>

                {tax > 0 && (
                  <div className="summary-row" style={baseStyles.summaryRow}>
                    <span>
                      Tax
                      {tax > 0 && (
                        <span style={{ fontSize: '10px', color: '#64748b' }}>
                          {' '}({tax}{taxType === 'percentage' ? '%' : '₹'})
                        </span>
                      )}:
                    </span>
                    <span>+₹{taxAmount.toFixed(2)}</span>
                  </div>
                )}

                <div className="summary-row summary-row-total" style={{ ...baseStyles.summaryRow, ...baseStyles.summaryRowTotal }}>
                  <span>Total:</span>
                  <span>₹{total.toFixed(2)}</span>
                </div>
              </div>

              {/* Compact Read-Only Payment Summary on Screen Preview (hidden on print) */}
              <div className="payment-section" style={baseStyles.receiptPaymentBox}>
                <div style={{ ...baseStyles.billInfoRow, marginBottom: '3px' }}>
                  <span>Method:</span>
                  <strong style={{ color: '#0f172a', textTransform: 'uppercase' }}>{paymentMethod}</strong>
                </div>
                <div style={{ ...baseStyles.billInfoRow, marginBottom: '3px' }}>
                  <span>Paid:</span>
                  <strong style={{ color: '#0f172a' }}>₹{paidAmount.toFixed(2)}</strong>
                </div>
                <div style={{ ...baseStyles.billInfoRow, marginBottom: paymentMethod === 'cash' || (due > 0 && paymentStatus !== 'pending') ? '3px' : 0 }}>
                  <span>Status:</span>
                  <strong style={{
                    color: paymentStatus === 'paid' ? '#16a34a' :
                      paymentStatus === 'partial' ? '#d97706' : '#dc2626'
                  }}>
                    {paymentStatus.toUpperCase()}
                  </strong>
                </div>
                {paymentMethod === 'cash' && (
                  <div style={{ ...baseStyles.billInfoRow, marginBottom: due > 0 && paymentStatus !== 'pending' ? '3px' : 0 }}>
                    <span>Change:</span>
                    <strong style={{ color: paidAmount >= total ? '#16a34a' : '#dc2626' }}>₹{change.toFixed(2)}</strong>
                  </div>
                )}
                {due > 0 && paymentStatus !== 'pending' && (
                  <div style={{ ...baseStyles.billInfoRow, marginBottom: 0 }}>
                    <span>Due:</span>
                    <strong style={{ color: '#dc2626' }}>₹{due.toFixed(2)}</strong>
                  </div>
                )}
              </div>

              <div className="bill-footer" style={baseStyles.billFooter}>
                <p style={baseStyles.billFooterP}>Thank you for your purchase!</p>
                <p style={baseStyles.billFooterP}>Goods once sold not returnable</p>
                <p style={baseStyles.billFooterP}>** Computer generated bill **</p>
                {paymentMethod !== 'cash' && transactionId && (
                  <p style={baseStyles.billFooterP}>
                    {paymentMethod.toUpperCase()}: {transactionId}
                  </p>
                )}
                <div style={{ marginTop: '6px', paddingTop: '5px', borderTop: '1px dotted #cbd5e1', fontSize: '10px', color: '#64748b' }}>
                  Bill created by: {createdBy}
                </div>
              </div>
            </div>

            <div style={baseStyles.actionButtons} className="no-print">
              <button
                type="button"
                style={{
                  ...baseStyles.btn,
                  ...baseStyles.btnPrimary,
                  ...(loading || activeProducts.length === 0 ? baseStyles.btnDisabled : {})
                }}
                onClick={handlePrint}
                disabled={loading || activeProducts.length === 0}
              >
                {loading ? '⏳ Saving...' : '🖨️ Print'}
              </button>
              <button
                type="button"
                style={{
                  ...baseStyles.btn,
                  ...baseStyles.btnSuccess,
                  ...(loading || activeProducts.length === 0 ? baseStyles.btnDisabled : {})
                }}
                onClick={handlePaymentComplete}
                disabled={loading || activeProducts.length === 0}
              >
                {loading ? '⏳ Saving...' : '💰 Pay & Download'}
              </button>
              <button
                type="button"
                style={{
                  ...baseStyles.btn,
                  ...baseStyles.btnInfo,
                  ...(loading ? baseStyles.btnDisabled : {})
                }}
                onClick={handleNewBill}
                disabled={loading}
                title="Start a fresh bill"
              >
                🆕 New Bill
              </button>
              <button
                type="button"
                style={{
                  ...baseStyles.btn,
                  ...baseStyles.btnDanger,
                  ...(loading ? baseStyles.btnDisabled : {})
                }}
                onClick={() => clearBill(true)}
                disabled={loading}
                title="Delete current draft bill"
              >
                🗑️ Delete Draft
              </button>
            </div>

            {/* WhatsApp Share Button - Always visible when bill is saved */}
            {showWhatsApp && lastGeneratedBill && (
              <button
                type="button"
                style={baseStyles.whatsappButton}
                onClick={handleWhatsAppShare}
                onMouseEnter={(e) => e.currentTarget.style.background = '#128C7E'}
                onMouseLeave={(e) => e.currentTarget.style.background = '#25D366'}
              >
                <span>📱</span>
                Share Bill on WhatsApp to {customerPhone || 'Customer'}
              </button>
            )}

            {billSaved && (
              <p style={{ fontSize: '11.5px', color: '#16a34a', fontWeight: '600', textAlign: 'center', marginTop: '8px', marginBottom: 0 }}>
                ✓ Bill saved to database
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Hidden download link */}
      <a ref={downloadLinkRef} style={baseStyles.downloadLink}></a>
    </>
  );
};

export default Bill;