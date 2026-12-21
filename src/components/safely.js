import toast from 'react-hot-toast';
import { accountMessage } from '../context/AccountContext.jsx';

/** Run an account action and show a toast if a rule or the save fails. Resolves true on success. */
export async function safely(action, success) {
  try {
    await action();
    if (success) toast.success(success);
    return true;
  } catch (e) {
    toast.error(accountMessage(e));
    return false;
  }
}
