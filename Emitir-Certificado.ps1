param([Parameter(Mandatory)][ipaddress]$Address)
$ErrorActionPreference='Stop'
$folder=Join-Path $PSScriptRoot '.private'
$ca=[Security.Cryptography.X509Certificates.X509Certificate2]::CreateFromPemFile((Join-Path $PSScriptRoot 'mobile/club-ca.cer'),(Join-Path $folder 'homologacao.key'))
$rsa=[Security.Cryptography.RSA]::Create(2048)
try {
  $request=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=Bar Campeao Test Server',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $names=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $names.AddIpAddress($Address)
  $request.CertificateExtensions.Add($names.Build())
  $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false,$false,0,$true))
  $usage=[Security.Cryptography.OidCollection]::new()
  [void]$usage.Add([Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1'))
  $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($usage,$true))
  $serial=[Security.Cryptography.RandomNumberGenerator]::GetBytes(16)
  $leaf=$request.Create($ca,[datetimeoffset]::UtcNow.AddMinutes(-2),[datetimeoffset]::UtcNow.AddDays(7),$serial)
  [IO.File]::WriteAllText((Join-Path $folder 'test.pem'),$leaf.ExportCertificatePem())
  [IO.File]::WriteAllText((Join-Path $folder 'test.key'),$rsa.ExportPkcs8PrivateKeyPem())
  $leaf.Dispose()
} finally {$ca.Dispose();$rsa.Dispose()}
