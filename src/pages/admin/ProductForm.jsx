import { useRef, useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import {
  MAX_DESCUENTO,
  formatPrice,
  precioFinal,
} from '../../lib/pricing'
import {
  deleteProductImage,
  uploadProductImage,
  validateImageFile,
} from '../../lib/storage'

const isMissingColumn = (error) =>
  Boolean(
    error &&
      (error.code === 'PGRST204' ||
        error.code === '42703' ||
        /could not find the '?descuento_porcentaje'? column|column .*descuento_porcentaje.* does not exist/i.test(
          `${error.message} ${error.details}`
        ))
  )

export function ProductForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEditing = !!id

  const [form, setForm] = useState({
    nombre: '',
    descripcion: '',
    precio: '',
    categoria: '',
    stock: '',
    imagen_url: '',
    descuento_porcentaje: '0',
    activo: true,
  })
  const [loading, setLoading] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState([])
  const [selectedImageName, setSelectedImageName] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    fetchCategories()
    if (isEditing) {
      fetchProduct()
    }
  }, [id])

  const fetchCategories = async () => {
    const { data } = await supabase
      .from('categorias')
      .select('*')
      .order('nombre')

    setCategories(data || [])
  }

  const fetchProduct = async () => {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('id', id)
      .single()

    if (data) {
      setForm({
        nombre: data.nombre,
        descripcion: data.descripcion || '',
        precio: data.precio,
        categoria: data.categoria,
        stock: data.stock,
        imagen_url: data.imagen_url || '',
        descuento_porcentaje: String(data.descuento_porcentaje ?? 0),
        activo: data.activo,
      })
    }
  }

  const descuento = Math.min(
    Math.max(Number(form.descuento_porcentaje) || 0, 0),
    MAX_DESCUENTO
  )
  const finalPrice = precioFinal({
    precio: form.precio,
    descuento_porcentaje: descuento,
  })

  const persist = async (payload) => {
    if (isEditing) {
      return supabase.from('productos').update(payload).eq('id', id)
    }
    return supabase.from('productos').insert([payload])
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const base = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion,
      precio: parseFloat(form.precio) || 0,
      categoria: form.categoria,
      stock: parseInt(form.stock, 10) || 0,
      imagen_url: form.imagen_url || null,
      activo: form.activo,
    }

    let { error: saveError } = await persist({
      ...base,
      descuento_porcentaje: descuento,
    })

    let discountSkipped = false
    if (saveError && isMissingColumn(saveError)) {
      const retry = await persist(base)
      saveError = retry.error
      discountSkipped = !saveError
    }

    setLoading(false)

    if (saveError) {
      setError(saveError.message || 'No se pudo guardar el producto.')
      return
    }

    if (discountSkipped) {
      alert(
        'Producto guardado. La columna de descuentos todavía no existe: ejecutá supabase-migration-v2.sql para activarlos.'
      )
    }

    navigate('/admin/productos')
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const validation = validateImageFile(file)
    if (validation) {
      setError(validation)
      return
    }

    setError('')
    setUploadingImage(true)

    const result = await uploadProductImage(file, form.nombre || 'producto')

    setUploadingImage(false)

    if (result.error) {
      setError(result.error)
      return
    }

    setSelectedImageName(file.name)
    setForm((prev) => ({ ...prev, imagen_url: result.url }))
  }

  const handleRemoveImage = () => {
    setForm((prev) => ({ ...prev, imagen_url: '' }))
    setSelectedImageName('')
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-800 mb-8">
        {isEditing ? 'Editar producto' : 'Nuevo producto'}
      </h1>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <Input
          label="Nombre"
          name="nombre"
          value={form.nombre}
          onChange={handleChange}
          required
        />

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Descripción</label>
          <textarea
            name="descripcion"
            value={form.descripcion}
            onChange={handleChange}
            rows={3}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Precio (BS)"
            name="precio"
            type="number"
            step="0.01"
            min="0"
            value={form.precio}
            onChange={handleChange}
            required
          />

          <Input
            label="Stock"
            name="stock"
            type="number"
            min="0"
            value={form.stock}
            onChange={handleChange}
            required
          />

          <Input
            label="Descuento (%)"
            name="descuento_porcentaje"
            type="number"
            min="0"
            max={MAX_DESCUENTO}
            step="1"
            value={form.descuento_porcentaje}
            onChange={handleChange}
          />
        </div>

        {descuento > 0 && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            Precio final con {descuento}% de descuento:{' '}
            <strong>{formatPrice(finalPrice)}</strong>{' '}
            <span className="text-rose-400 line-through">
              {formatPrice(Number(form.precio) || 0)}
            </span>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Categoría</label>
          <select
            name="categoria"
            value={form.categoria}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            required
          >
            <option value="">Seleccionar categoría</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Imagen del producto
          </label>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="w-full sm:w-36 h-36 bg-white border border-slate-200 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0">
                {form.imagen_url ? (
                  <img
                    src={form.imagen_url}
                    alt="Vista previa del producto"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-400 px-3">
                    <ImagePlus size={28} className="mx-auto mb-2" />
                    <p className="text-xs">Sin imagen</p>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-2"
                  >
                    {uploadingImage ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Upload size={16} />
                    )}
                    {uploadingImage ? 'Subiendo…' : 'Subir imagen'}
                  </Button>

                  {form.imagen_url && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={handleRemoveImage}
                      disabled={uploadingImage}
                      className="inline-flex items-center gap-2 text-slate-500"
                    >
                      <Trash2 size={16} />
                      Quitar
                    </Button>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  JPG, PNG, WebP o GIF. Máximo 5 MB. Se guarda en Supabase Storage.
                </p>
                {selectedImageName && (
                  <p className="text-xs text-slate-500 truncate">
                    Archivo: {selectedImageName}
                  </p>
                )}

                <Input
                  label="O pegá una URL de imagen"
                  name="imagen_url"
                  type="url"
                  value={form.imagen_url}
                  onChange={handleChange}
                  placeholder="https://..."
                />
              </div>
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="activo"
            checked={form.activo}
            onChange={handleChange}
            className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
          />
          <span className="text-sm text-slate-700">Producto activo</span>
        </label>

        {error && <p className="text-sm text-error">{error}</p>}

        <div className="flex gap-3 pt-4">
          <Button type="button" variant="secondary" onClick={() => navigate('/admin/productos')}>
            Cancelar
          </Button>
          <Button type="submit" disabled={loading || uploadingImage}>
            {loading ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
          </Button>
        </div>
      </form>
    </div>
  )
}
