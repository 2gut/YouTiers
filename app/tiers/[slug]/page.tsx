import { redirect } from 'next/navigation'
import { TierPage } from '@/components/TierPage'
export default async function Page({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params
  if(slug.toLowerCase()!=='vanilla') redirect('/tiers/vanilla')
  return <TierPage slug="vanilla"/>
}
