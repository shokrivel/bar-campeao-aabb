module.exports = ({config}) => {
  const demo = process.env.EXPO_PUBLIC_DEMO === '1'
  if (!demo && process.env.EAS_BUILD && !/^https:\/\//.test(process.env.EXPO_PUBLIC_API_URL || '')) {
    throw Error('Configure EXPO_PUBLIC_API_URL com o endereço HTTPS da API.')
  }
  return {
    ...config,
    name: demo ? 'Bar Campeão Demo' : config.name,
    icon: './logo.png',
    android: {...config.android,versionCode:6,package:config.android.package+(demo?'.demo':'')},
    ios: {...config.ios,buildNumber:'6',bundleIdentifier:config.ios.bundleIdentifier+(demo?'.demo':'')}
  }
}
