declare module 'react-native-razorpay' {
  type RazorpayOptions = Record<string, unknown>
  type RazorpayResult = Record<string, string>
  const RazorpayCheckout: { open(options: RazorpayOptions): Promise<RazorpayResult> }
  export default RazorpayCheckout
}
