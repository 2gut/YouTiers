import { Admin } from '@/components/Site'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/server/auth'

const allowedRoles = ['Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner']
export default async function Page(){
  const user = await getSession()
  if (!user || !allowedRoles.includes(user.role)) redirect('/')
  return <Admin/>
}
