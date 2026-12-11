import { Component, computed, input, output } from '@angular/core';
import { CUARTOS_ILIMITADOS, LIMITE_ILIMITADO, Plan } from '../../../../../core/models/plan.model';
import { formatMoney } from '../../../../../core/utils/format';

@Component({
  selector: 'app-plan-card',
  standalone: true,
  templateUrl: './plan-card.html',
  styleUrl: './plan-card.css',
})
export class PlanCard {
  plan = input.required<Plan>();
  canWrite = input(false);
  toggling = input(false);

  edit = output<Plan>();
  remove = output<Plan>();
  toggle = output<Plan>();

  readonly price = computed(() => formatMoney(this.plan().precioMensual));
  readonly propiedadesLabel = computed(() =>
    this.plan().propiedadesLimite >= LIMITE_ILIMITADO ? 'Ilimitadas' : `Hasta ${this.plan().propiedadesLimite}`
  );
  readonly limitLabel = computed(() =>
    this.plan().cuartosLimite >= CUARTOS_ILIMITADOS ? 'Ilimitadas' : `Hasta ${this.plan().cuartosLimite}`
  );
}
