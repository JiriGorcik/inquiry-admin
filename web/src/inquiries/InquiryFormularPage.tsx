import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import './InquiryFormularPage.css';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createInquiry } from '../api/inquiries.ts';
import { useNavigate } from 'react-router';
import {
  createInquirySchema,
  type CreateInquiryInput,
  type CreateInquiryBody,
} from '@inquiry-admin/shared';

const InquiryFormularPage = () => {
  let navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateInquiryInput, unknown, CreateInquiryBody>({
    resolver: zodResolver(createInquirySchema),
  });

  const create = useMutation({
    mutationFn: (input: CreateInquiryBody) => createInquiry(input),
    onSuccess: async (inquiry) => {
      await queryClient.invalidateQueries({ queryKey: ['inquiries'] });
      navigate(`/inquiries/${inquiry.id}`);
    },
  });

  return (
    <main className="inquiry-form">
      <h1>Nová poptávka</h1>
      <form
        noValidate
        onSubmit={handleSubmit((values) => create.mutate(values))}
      >
        <div className="field">
          <label htmlFor="name">Jméno</label>
          <input
            id="name"
            aria-invalid={errors.name ? true : undefined}
            {...register('name')}
          />
          {errors.name && <span>{errors.name.message}</span>}
        </div>

        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            aria-invalid={errors.email ? true : undefined}
            {...register('email')}
          />
          {errors.email && <span>{errors.email.message}</span>}
        </div>

        <div className="field">
          <label htmlFor="phone">Telefon</label>
          <input
            id="phone"
            aria-invalid={errors.phone ? true : undefined}
            {...register('phone')}
          />
          {errors.phone && <span>{errors.phone.message}</span>}
        </div>

        <div className="field">
          <label htmlFor="service">Druh zakázky</label>
          <select
            id="service"
            aria-invalid={errors.service ? true : undefined}
            {...register('service')}
          >
            <option value="">Vyber...</option>
            <option value="kuchyne">Kuchyně</option>
            <option value="skrine">Vestavěné skříně</option>
            <option value="schody">Schody</option>
            <option value="nabytek">Nábytek na míru</option>
            <option value="jine">Něco jiného</option>
          </select>
          {errors.service && <span>{errors.service.message}</span>}
        </div>

        <div className="field field-wide">
          <label htmlFor="message">Zpráva</label>
          <textarea
            id="message"
            rows={6}
            aria-invalid={errors.message ? true : undefined}
            {...register('message')}
          />
          {errors.message && <span>{errors.message.message}</span>}
        </div>

        <button disabled={create.isPending}>Uložit poptávku</button>

        {create.isError && (
          <span role="alert">Poptávku se nepodařilo uložit.</span>
        )}
      </form>
    </main>
  );
};
export default InquiryFormularPage;
