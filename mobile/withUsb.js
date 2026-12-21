// Only the separately packaged USB build may use HTTP on loopback.
const {withAndroidManifest,withDangerousMod}=require('expo/config-plugins')
const fs=require('node:fs'),path=require('node:path')
module.exports=config=>{
  config=withAndroidManifest(config,mod=>{
    const attrs=mod.modResults.manifest.application[0].$
    attrs['android:networkSecurityConfig']='@xml/usb_network'
    return mod
  })
  return withDangerousMod(config,['android',async mod=>{
    const dir=path.join(mod.modRequest.platformProjectRoot,'app/src/main/res/xml')
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,'usb_network.xml'),`<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false"/>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>`)
    return mod
  }])
}
