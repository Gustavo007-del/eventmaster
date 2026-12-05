import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get('category')
    const equipmentId = searchParams.get('id')
    const startDate = searchParams.get('startDate') || undefined
    const endDate = searchParams.get('endDate') || undefined
    if ((startDate && !endDate) || (!startDate && endDate)) return NextResponse.json({ error: 'Both startDate and endDate are required' }, { status: 400 })
    const allEquipments = await db.getAllEquipments(startDate, endDate)
    const equipments = allEquipments.filter(item => (!category || item.category === category) && (!equipmentId || Number(item.id) === Number(equipmentId)))

    return NextResponse.json({ equipments })
  } catch (error) {
    console.error('Equipment fetch error:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
