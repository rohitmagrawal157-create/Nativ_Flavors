'use client'

import { clientPage } from '@/lib/client-page'

const View = clientPage(() => import('@/components/user_profile/UserProfile'))

export default function Page() {
  return <View />
}
