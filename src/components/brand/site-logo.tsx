import brandLogo from '@/assets/img/Native Flavour Logo-02.png'

export default function SiteLogo({ size = 48 }: { size?: number }) {
  return (
    <img
      src={brandLogo}
      alt="Native Flavours"
      width={size}
      height={size}
      style={{ width: size, height: size, objectFit: 'contain', display: 'block', flexShrink: 0, background: 'transparent' }}
    />
  )
}
