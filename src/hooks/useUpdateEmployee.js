import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { employeeApi } from "../services/api";
import { problemText } from "../components/internships/internshipParts";

/** Saves what <EmployeeFormModal> sends: `mutate({ id, data, photo })`. */
export default function useUpdateEmployee(onSaved) {
  const queryClient = useQueryClient();
  return useMutation({
    // `photo` is a File, null to remove it, or undefined when it stays.
    mutationFn: async ({ id, data, photo }) => {
      let res = null;
      if (Object.keys(data).length) res = await employeeApi.update(id, data);
      if (photo) {
        const body = new FormData();
        body.append("file", photo);
        res = await employeeApi.uploadAvatar(id, body);
      } else if (photo === null) {
        res = await employeeApi.deleteAvatar(id);
      }
      return res;
    },
    onSuccess: (res) => {
      // 1. Surgical In-Memory Cache Surgery (Law 3): Immediately update the employee in all active paginated queries in RAM
      queryClient.setQueriesData({ queryKey: ["employees-paginated"] }, (old) => {
        if (!old || !old.items) return old;
        return {
          ...old,
          items: old.items.map((emp) =>
            emp.id === res.id
              ? {
                  ...emp,
                  ...res,
                  assigned_projects: emp.assigned_projects || res.assigned_projects,
                  managers: emp.managers || res.managers,
                }
              : emp
          ),
        };
      });

      // 2. Sync canonical employee-profile key
      queryClient.setQueryData(["employee-profile", res.id], res);

      // 3. Mark queries stale for background synchronization
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-stats"] });
      queryClient.invalidateQueries({ queryKey: ["all-employees-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["skills"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["employee-profile"] });
      onSaved?.();

      queryClient.invalidateQueries({ queryKey: ["internships"] });
      toast.success("Employee updated successfully");
    },
    onError: (err) => {
      // The details can be saved while the photo failed: show what is stored now.
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      toast.error(problemText(err, "Failed to update employee"));
    },
  });
}
