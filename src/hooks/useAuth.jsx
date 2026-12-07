import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext()

// Mientras la migración de perfiles no esté aplicada, esta cuenta conserva
// el acceso al panel. Una vez aplicada, manda el rol de la tabla `perfiles`.
const ADMIN_EMAILS = ['admin@mpps.qzz.io']

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState(null)
  const [roleLoading, setRoleLoading] = useState(false)

  useEffect(() => {
    let active = true

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active) return
        setUser(session?.user ?? null)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const userId = user?.id

  useEffect(() => {
    let active = true

    if (!userId) {
      setRole(null)
      setRoleLoading(false)
      return () => {
        active = false
      }
    }

    setRoleLoading(true)
    supabase
      .from('perfiles')
      .select('rol')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (!error && data?.rol) {
          setRole(data.rol)
        } else {
          setRole(null)
        }
        setRoleLoading(false)
      })
      .catch(() => {
        if (!active) return
        setRole(null)
        setRoleLoading(false)
      })

    return () => {
      active = false
    }
  }, [userId])

  const signIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { data, error }
  }, [])

  const signUp = useCallback(async (email, password, phone) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          phone: phone,
        },
      },
    })
    return { data, error }
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setRole(null)
  }, [])

  const isAdminEmail = ADMIN_EMAILS.includes((user?.email || '').toLowerCase())
  const isAdmin = role ? role === 'admin' : isAdminEmail

  const value = useMemo(
    () => ({
      user,
      loading,
      role,
      roleLoading,
      isAdmin,
      signIn,
      signUp,
      signOut,
    }),
    [user, loading, role, roleLoading, isAdmin, signIn, signUp, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
