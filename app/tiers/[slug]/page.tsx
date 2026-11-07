import { TierPage } from '@/components/Site'
export default async function Page({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params
  return <TierPage slug={slug}/>
}
