import bindings from '@/lib/bindings.generated.json'

export const dynamic = 'force-static'

export function GET() {
  return Response.json(bindings)
}
