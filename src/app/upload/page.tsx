import { PageHeader } from "@/components/shared/page-header";
import { UploadClient } from "@/components/upload/upload-client";

export default function UploadPage() {
  return (
    <>
      <PageHeader
        title="Subir Datos de Pacientes"
        description="Seleccione un archivo .xlsx para agregar nuevos registros de pacientes."
      />
      <UploadClient />
    </>
  );
}
