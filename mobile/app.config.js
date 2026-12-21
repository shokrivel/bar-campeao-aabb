module.exports = ({config}) => {
  const demo = process.env.EXPO_PUBLIC_DEMO === '1'
  const usb = process.env.EXPO_PUBLIC_USB === '1'
  if (usb && demo) throw Error('Escolha apenas um modo')
  if (!usb && !demo && process.env.EAS_BUILD && !/^https:\/\//.test(process.env.EXPO_PUBLIC_API_URL || '')) {
    throw Error('Configure EXPO_PUBLIC_API_URL com o endereço HTTPS da API.')
  }
  return {
    ...config,
    plugins: [...(config.plugins||[]),...(usb?['./withUsb.js']:[])],
    name: usb ? 'Bar Campeão Teste' : demo ? 'Bar Campeão Demo' : config.name,
    icon: './logo.png',
    android: {...config.android,versionCode:11,package:config.android.package+(usb?'.usb':demo?'.demo':'')},
    ios: {...config.ios,buildNumber:'11',bundleIdentifier:config.ios.bundleIdentifier+(demo?'.demo':'')}
  }
}
