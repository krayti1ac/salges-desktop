import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { getSharedFilePath } from '@/lib/shared-paths'

export async function POST(req: NextRequest) {
  try {
    let pdfPath = ''
    let isTemp = false

    const contentType = req.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const file = formData.get('file') as File | null
      if (!file) {
        return NextResponse.json({ error: 'No PDF file uploaded' }, { status: 400 })
      }
      const buffer = Buffer.from(await file.arrayBuffer())
      const tempPath = path.join(os.tmpdir(), `suivi_${Date.now()}_${file.name}`)
      await fs.promises.writeFile(/*turbopackIgnore: true*/ tempPath, buffer)
      pdfPath = tempPath
      isTemp = true
    } else {
      const body = await req.json().catch(() => ({}))
      pdfPath = body.filePath || getSharedFilePath('Suivi clt 4358_mois 09-26.pdf')
    }

    if (!fs.existsSync(/*turbopackIgnore: true*/ pdfPath)) {
      return NextResponse.json(
        { error: `File not found: ${pdfPath}` },
        { status: 404 }
      )
    }

    const scriptPath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'scripts', 'parse_suivi_fournisseur_pdf.py')

    const result = await new Promise<any>((resolve, reject) => {
      const py = spawn('python', [scriptPath, pdfPath], { windowsHide: true })

      let stdout = ''
      let stderr = ''

      py.stdout.on('data', (d) => {
        stdout += d.toString('utf-8')
      })

      py.stderr.on('data', (d) => {
        stderr += d.toString('utf-8')
      })

      py.on('close', (code) => {
        if (isTemp) {
          try {
            fs.unlinkSync(/*turbopackIgnore: true*/ pdfPath)
          } catch {}
        }
        if (code === 0) {
          try {
            // Find JSON in stdout
            const jsonStart = stdout.indexOf('{')
            if (jsonStart >= 0) {
              const parsed = JSON.parse(stdout.substring(jsonStart))
              resolve(parsed)
            } else {
              reject(new Error(`No JSON output found in python response: ${stdout}`))
            }
          } catch (e: any) {
            reject(new Error(`Failed to parse Python JSON: ${e.message}\nOutput: ${stdout}`))
          }
        } else {
          reject(new Error(`Python process exited with code ${code}: ${stderr}`))
        }
      })

      py.on('error', (err) => {
        if (isTemp) {
          try {
            fs.unlinkSync(/*turbopackIgnore: true*/ pdfPath)
          } catch {}
        }
        reject(err)
      })
    })

    return NextResponse.json(result, { status: 200 })
  } catch (err: any) {
    console.error('Error in parse-suivi-pdf:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to parse PDF', details: String(err) },
      { status: 500 }
    )
  }
}

