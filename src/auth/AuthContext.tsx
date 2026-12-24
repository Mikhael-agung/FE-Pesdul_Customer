import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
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
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));

    useEffect(() => {
        if (!localStorage.getItem(TOKEN_KEY)) return;
        api
            .get("/auth/me")
            .then((response) => setUser(response.data.data))
            .catch((error) => {
                // Jaringan putus atau cabang tutup bukan alasan mengeluarkan akun.
                if (isCurrentSessionRejected(error)) localStorage.removeItem(TOKEN_KEY);
            })
            .finally(() => setLoading(false));
    }, []);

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

    const logout = async () => {
        try {
            await api.post("/auth/logout");
        } finally {
            localStorage.removeItem(TOKEN_KEY);
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, loginGoogle, linkGoogle, logout }}>
            {children}
        </AuthContext.Provider>
    );
}
