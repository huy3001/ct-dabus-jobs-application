import { useCallback, useEffect, useState } from 'react';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import type { DabusJobsResponse } from '../types/dabusJobs';

type Environment = {
  dabusServiceUrl?: string;
};

const getError = (reason: unknown): Error => {
  if (reason instanceof Error) {
    return reason;
  }

  if (typeof reason === 'string') {
    return new Error(reason);
  }

  return new Error('Unable to load Dabus jobs.');
};

export const useDabusJobs = () => {
  const dabusServiceUrl = useApplicationContext<
    string | undefined,
    Environment
  >((context) => context.environment.dabusServiceUrl);
  const dispatch = useAsyncDispatch<
    ReturnType<typeof actions.forwardTo.get>,
    DabusJobsResponse
  >();
  const [data, setData] = useState<DabusJobsResponse | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | undefined>();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(undefined);

    try {
      if (!dabusServiceUrl) {
        throw new Error(
          'Dabus service URL is not configured. Set DABUS_SERVICE_URL and reload the application.'
        );
      }

      const response = await dispatch(
        actions.forwardTo.get({
          uri: `${dabusServiceUrl.replace(/\/$/, '')}/api/dabus/jobs`,
          includeUserPermissions: true,
        })
      );
      setData(response);
    } catch (reason) {
      setError(getError(reason));
    } finally {
      setIsLoading(false);
    }
  }, [dabusServiceUrl, dispatch]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, isLoading, error, refetch };
};

export default useDabusJobs;
