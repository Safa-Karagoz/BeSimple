export function getEnv<const T extends string | readonly string[]>(env: T): T extends string ? string : { [K in T[number]]: string } {
  if(Array.isArray(env)) {
    const unfoldedEnvs: Record<string, string> = {};
    const errors: string[] = []
    env.forEach((e: string) => {
      try {   
        const fetched = process.env[e]
        if(fetched) unfoldedEnvs[e] = fetched
        else throw e;
      } catch (err: unknown) {
        if(typeof err === 'string') {
            errors.push(err)
        }
      }
    })
    
    if(errors.length) {
      throw new Error(`Environment variables not set: ${errors.join(", ")}`)
    }

    return unfoldedEnvs as T extends string ? string : { [K in T[number]]: string; };
  }

  if(typeof env === 'string') {
    return process.env[env] as T extends string ? string : { [K in T[number]]: string; };
  }

  throw new Error(`Unmatched type for environment variable: ${env}`);
}

export function getEnvOptional<T extends string = string>(key: string): T | undefined {
  return process.env[key] as T | undefined;
}
