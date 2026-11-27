import { Component, input, output, ViewEncapsulation } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faTimes } from '@fortawesome/free-solid-svg-icons';

@Component({
  selector: 'app-filtro-limpiable',
  standalone: true,
  imports: [MatTooltipModule, FontAwesomeModule],
  encapsulation: ViewEncapsulation.None,
  template: `
    <ng-content></ng-content>
    @if (valor() !== '' && valor() !== null) {
      <button type="button"
        class="limpiar btn-icon-chico btn-sm btn-light position-absolute top-50 end-0 translate-middle-y btn-rojo-chico"
        [attr.aria-label]="etiqueta()" [matTooltip]="etiqueta()" (click)="limpiar.emit()">
        <fa-icon [icon]="faTimes"></fa-icon>
      </button>
    }
  `,
  styles: [`
    app-filtro-limpiable {
      display: block;
      position: relative;
    }

    app-filtro-limpiable:has(> .limpiar) > input {
      padding-inline-end: 2.25rem;
    }

    app-filtro-limpiable:has(> .limpiar) > .form-select {
      padding-inline-end: 3.75rem;
      background-position: right 2.25rem center;
    }
  `],
})
export class FiltroLimpiableComponent {
  readonly faTimes = faTimes;
  readonly valor = input.required<string | number | null>();
  readonly etiqueta = input.required<string>();
  readonly limpiar = output<void>();
}
