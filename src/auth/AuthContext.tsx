import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, isCurrentSessionRejected, TOKEN_KEY } from "../lib/api";

export type User = { id: number; name: string; identifier: string; google_linked?: boolean };

type AuthContextValue = {
    user: User | null;
    loading: boolean;
    login: (identifier: string, password: string) => Promise<void>;
    register: (details: {
        name: string;
        identifier: string;
        password: string;
        password_confirmation: string;
    }) => Promise<void>;
    loginGoogle: (token: string) => Promise<void>;
    linkGoogle: (token: string) => Promise<void>;
    logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));

    useEffect(() => {
        if (!localStorage.getItem(TOKEN_KEY)) return;
        api
            .get("/auth/me")
            .then((response) => {
                // Sudah keluar selagi menunggu jawaban: jangan masukkan lagi.
                if (localStorage.getItem(TOKEN_KEY)) setUser(response.data.data);
            })
            .catch((error) => {
                // Jaringan putus atau cabang tutup bukan alasan mengeluarkan akun.
                if (isCurrentSessionRejected(error)) localStorage.removeItem(TOKEN_KEY);
            })
            .finally(() => setLoading(false));
    }, []);

    /** Keluar di perangkat ini, termasuk data akun yang masih tersimpan di memori. */
    const endSession = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY);
        queryClient.clear();
        setUser(null);
    }, [queryClient]);

    // Tab lain keluar: tab ini tidak boleh terus menampilkan akun dan pesanannya.
    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if ((event.key === TOKEN_KEY || event.key === null) && !localStorage.getItem(TOKEN_KEY)) endSession();
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, [endSession]);

    const save = (session: { user: User; token: string }) => {
        localStorage.setItem(TOKEN_KEY, session.token);
        setUser(session.user);
    };

    const login: AuthContextValue["login"] = async (identifier, password) => {
        const response = await api.post("/auth/login", { identifier, password });
        save(response.data.data);
    };

    const register: AuthContextValue["register"] = async (details) => {
        const response = await api.post("/auth/register", details);
        save(response.data.data);
    };

    const loginGoogle: AuthContextValue['loginGoogle'] = async (id_token) => { 
        const response = await api.post('/auth/google', {id_token});
        save(response.data.data);
    };

    const linkGoogle: AuthContextValue['linkGoogle'] = async (id_token) => {
        const response = await api.post('/auth/google/link', { id_token });
        setUser(response.data.data);
    };

    // Keluar dulu, baru server diberi tahu: server yang lambat atau mati tidak boleh menahan tombol Keluar.
    const logout = async () => {
        const token = localStorage.getItem(TOKEN_KEY);
        endSession();
        if (!token) return;
        await api.post("/auth/logout", null, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {
            /* token mungkin sudah tidak berlaku; di perangkat ini sudah keluar */
        });
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, loginGoogle, linkGoogle, logout }}>
            {children}
        </AuthContext.Provider>
    );
}
